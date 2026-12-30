import { existsSync } from 'node:fs';
import { join } from 'node:path';
import express from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { endSession, hashPassword, requireUser, startSession, verifyPassword } from './auth.js';
import * as schema from './validation.js';

const { parse } = schema;
const fail = (status, message) => Object.assign(new Error(message), { status });
const now = () => new Date().toISOString();

const publicUser = (user) => ({ id: user.id, name: user.name, email: user.email, dailyGoal: user.daily_goal });

export const createApp = ({ db, distPath, limitLogins = true, trustProxy = false }) => {
    const app = express();
    if (trustProxy) app.set('trust proxy', 1);

    app.use(helmet({
        // The app also has to work over plain http on a local network.
        contentSecurityPolicy: { directives: { upgradeInsecureRequests: null } },
        strictTransportSecurity: trustProxy,
    }));

    const api = express.Router();
    app.use('/api', api);

    api.use((req, res, next) => {
        res.set('Cache-Control', 'no-store');
        // Other websites cannot send JSON here without permission, which blocks forged requests.
        const changesData = !['GET', 'HEAD'].includes(req.method);
        if (changesData && !req.is('application/json')) return next(fail(415, 'Send the request as JSON.'));
        next();
    });
    api.use(express.json({ limit: '2mb' }));

    // ---------- Accounts ----------
    const limiter = limitLogins
        ? rateLimit({
            windowMs: 15 * 60 * 1000,
            limit: 20,
            skipSuccessfulRequests: true,
            message: { error: 'Too many attempts. Please try again in a few minutes.' },
        })
        : (req, res, next) => next();
    const findByEmail = (email) => db.get('SELECT * FROM users WHERE email = ?', email);

    api.post('/auth/signup', limiter, async (req, res) => {
        const { name, email, password } = parse(schema.signup, req.body);
        const passwordHash = await hashPassword(password);
        const user = await db.get(`
            INSERT INTO users (name, email, password_hash, created_at) VALUES (?, ?, ?, ?)
            ON CONFLICT (email) DO NOTHING RETURNING *
        `, name, email, passwordHash, now());
        if (!user) throw fail(409, 'This email is already registered. Please log in instead.');
        await startSession(db, req, res, user.id);
        res.status(201).json({ user: publicUser(user) });
    });

    // Compared against when the email is unknown, so both cases take equally long.
    const decoyHash = hashPassword('no such account');

    api.post('/auth/login', limiter, async (req, res) => {
        const { email, password } = parse(schema.login, req.body);
        const user = await findByEmail(email);
        const matches = await verifyPassword(password, user?.password_hash ?? await decoyHash);
        if (!user || !matches) throw fail(401, 'Incorrect email or password.');
        await startSession(db, req, res, user.id);
        res.json({ user: publicUser(user) });
    });

    api.post('/auth/logout', async (req, res) => {
        await endSession(db, req, res);
        res.status(204).end();
    });

    // Everything below needs a signed-in user.
    api.use(requireUser(db));

    api.get('/auth/me', (req, res) => res.json({ user: publicUser(req.user) }));

    api.patch('/account', async (req, res) => {
        const { name = req.user.name, dailyGoal = req.user.daily_goal } = parse(schema.account, req.body);
        await db.run('UPDATE users SET name = ?, daily_goal = ? WHERE id = ?', name, dailyGoal, req.user.id);
        res.json({ user: publicUser({ ...req.user, name, daily_goal: dailyGoal }) });
    });

    const checkPassword = async (req, password) => {
        if (!(await verifyPassword(password, req.user.password_hash))) throw fail(403, 'Your current password is incorrect.');
    };

    api.post('/account/password', limiter, async (req, res) => {
        const { currentPassword, newPassword } = parse(schema.passwordChange, req.body);
        await checkPassword(req, currentPassword);
        const passwordHash = await hashPassword(newPassword);
        // Sign out every device, then this one back in.
        await db.transaction((tx) => tx.batch([
            ['UPDATE users SET password_hash = ? WHERE id = ?', passwordHash, req.user.id],
            ['DELETE FROM sessions WHERE user_id = ?', req.user.id],
        ]));
        await startSession(db, req, res, req.user.id);
        res.status(204).end();
    });

    api.delete('/account', limiter, async (req, res) => {
        await checkPassword(req, parse(schema.passwordOnly, req.body).password);
        const { id } = req.user;
        // Spelled out rather than left to foreign keys, which not every host enforces.
        await db.transaction((tx) => tx.batch([
            ['DELETE FROM steps WHERE task_id IN (SELECT id FROM tasks WHERE user_id = ?)', id],
            ['DELETE FROM focus_sessions WHERE user_id = ?', id],
            ['DELETE FROM tasks WHERE user_id = ?', id],
            ['DELETE FROM subjects WHERE user_id = ?', id],
            ['DELETE FROM sessions WHERE user_id = ?', id],
            ['DELETE FROM users WHERE id = ?', id],
        ]));
        await endSession(db, req, res);
        res.status(204).end();
    });

    // ---------- Subjects ----------
    const listSubjects = (userId, source = db) =>
        source.all('SELECT id, name, color FROM subjects WHERE user_id = ? ORDER BY name', userId);

    // Finds the subject by name or creates it with the least used colour.
    const subjectIdFor = async (tx, userId, name) => {
        if (!name) return null;
        const existing = await tx.get('SELECT id FROM subjects WHERE user_id = ? AND name = ?', userId, name);
        if (existing) return existing.id;
        const used = (await listSubjects(userId, tx)).map((subject) => subject.color);
        const count = (color) => used.filter((c) => c === color).length;
        const color = [1, 2, 3, 4, 5, 6, 7, 8].reduce((best, c) => (count(c) < count(best) ? c : best));
        return (await tx.get('INSERT INTO subjects (user_id, name, color) VALUES (?, ?, ?) RETURNING id', userId, name, color)).id;
    };

    api.patch('/subjects/:id', async (req, res) => {
        const changes = parse(schema.subject, req.body);
        const current = await db.get('SELECT * FROM subjects WHERE id = ? AND user_id = ?', req.params.id, req.user.id);
        if (!current) throw fail(404, 'Subject not found.');
        const { name, color } = { ...current, ...changes };
        const clash = await db.get('SELECT 1 FROM subjects WHERE user_id = ? AND name = ? AND id <> ?', req.user.id, name, current.id);
        if (clash) throw fail(409, 'You already have a subject with that name.');
        await db.run('UPDATE subjects SET name = ?, color = ? WHERE id = ?', name, color, current.id);
        res.json({ subjects: await listSubjects(req.user.id) });
    });

    api.delete('/subjects/:id', async (req, res) => {
        const [id, userId] = [req.params.id, req.user.id];
        await db.transaction((tx) => tx.batch([
            ['UPDATE tasks SET subject_id = NULL WHERE subject_id = ? AND user_id = ?', id, userId],
            ['UPDATE focus_sessions SET subject_id = NULL WHERE subject_id = ? AND user_id = ?', id, userId],
            ['DELETE FROM subjects WHERE id = ? AND user_id = ?', id, userId],
        ]));
        res.json({ subjects: await listSubjects(req.user.id) });
    });

    // ---------- Tasks ----------
    const listTasks = async (userId) => {
        const [tasks, allSteps] = await Promise.all([
            db.all('SELECT * FROM tasks WHERE user_id = ? AND deleted_at IS NULL ORDER BY id', userId),
            db.all(`
                SELECT steps.* FROM steps JOIN tasks ON tasks.id = steps.task_id
                WHERE tasks.user_id = ? ORDER BY steps.position
            `, userId),
        ]);
        const steps = Map.groupBy(allSteps, (step) => step.task_id);
        return tasks.map((task) => ({
                id: task.id,
                subjectId: task.subject_id,
                title: task.title,
                notes: task.notes,
                dueDate: task.due_date,
                priority: task.priority,
                completed: task.completed_at !== null,
                completedAt: task.completed_at,
                createdAt: task.created_at,
                steps: (steps.get(task.id) || []).map(({ title, done }) => ({ title, done: done === 1 })),
            }));
    };

    const saveSteps = (tx, taskId, steps) => tx.batch([
        ['DELETE FROM steps WHERE task_id = ?', taskId],
        ...steps.map((step, position) =>
            ['INSERT INTO steps (task_id, title, done, position) VALUES (?, ?, ?, ?)', taskId, step.title, step.done ? 1 : 0, position]),
    ]);

    const insertTask = (userId, subjectId, task) => [`
        INSERT INTO tasks (user_id, subject_id, title, notes, due_date, priority, completed_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
    `, userId, subjectId, task.title, task.notes, task.dueDate, task.priority, task.completedAt ?? null, now(), now()];

    // Task changes answer with the full lists, so the screen always matches the database.
    const sendPlanner = async (req, res, extra = {}) => {
        const [tasks, subjects] = await Promise.all([listTasks(req.user.id), listSubjects(req.user.id)]);
        res.json({ tasks, subjects, ...extra });
    };

    const listFocus = (userId) => db.all(`
        SELECT id, subject_id AS subjectId, task_id AS taskId, minutes, completed_at AS completedAt
        FROM focus_sessions WHERE user_id = ? ORDER BY completed_at
    `, userId);

    api.get('/planner', async (req, res) => sendPlanner(req, res, { focus: await listFocus(req.user.id) }));

    api.post('/tasks', async (req, res) => {
        const task = parse(schema.taskCreate, req.body);
        const id = await db.transaction(async (tx) => {
            const subjectId = await subjectIdFor(tx, req.user.id, task.subject);
            const row = await tx.get(...insertTask(req.user.id, subjectId, task));
            if (task.steps.length) await saveSteps(tx, row.id, task.steps);
            return row.id;
        });
        res.status(201);
        await sendPlanner(req, res, { id });
    });

    api.post('/tasks/import', async (req, res) => {
        const { tasks } = parse(schema.taskImport, req.body);
        await db.transaction(async (tx) => {
            const subjectIds = new Map();
            for (const { subject } of tasks) {
                if (!subjectIds.has(subject)) subjectIds.set(subject, await subjectIdFor(tx, req.user.id, subject));
            }
            await tx.batch(tasks.map((task) => insertTask(req.user.id, subjectIds.get(task.subject), task)));
        });
        res.status(201);
        await sendPlanner(req, res);
    });

    api.post('/tasks/bulk', async (req, res) => {
        const { ids, action } = parse(schema.taskBulk, req.body);
        const time = now();
        const statement = {
            complete: 'UPDATE tasks SET completed_at = ?1, updated_at = ?1 WHERE completed_at IS NULL',
            reopen: 'UPDATE tasks SET completed_at = NULL, updated_at = ?1 WHERE completed_at IS NOT NULL',
            delete: 'UPDATE tasks SET deleted_at = ?1 WHERE deleted_at IS NULL',
            restore: 'UPDATE tasks SET deleted_at = NULL, updated_at = ?1 WHERE deleted_at IS NOT NULL',
        }[action];
        // Deleted tasks are kept for a day so Undo works, then removed for good.
        const expired = [req.user.id, new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()];
        const expiredIds = '(SELECT id FROM tasks WHERE user_id = ? AND deleted_at < ?)';
        await db.transaction((tx) => tx.batch([
            ...ids.map((id) => [`${statement} AND user_id = ?2 AND id = ?3`, time, req.user.id, id]),
            [`DELETE FROM steps WHERE task_id IN ${expiredIds}`, ...expired],
            [`UPDATE focus_sessions SET task_id = NULL WHERE task_id IN ${expiredIds}`, ...expired],
            ['DELETE FROM tasks WHERE user_id = ? AND deleted_at < ?', ...expired],
        ]));
        await sendPlanner(req, res);
    });

    api.patch('/tasks/:id', async (req, res) => {
        const changes = parse(schema.taskUpdate, req.body);
        await db.transaction(async (tx) => {
            const task = await tx.get('SELECT * FROM tasks WHERE id = ? AND user_id = ? AND deleted_at IS NULL', req.params.id, req.user.id);
            if (!task) throw fail(404, 'This task no longer exists.');
            await tx.run(`
                UPDATE tasks SET subject_id = ?, title = ?, notes = ?, due_date = ?, priority = ?, updated_at = ? WHERE id = ?
            `,
                changes.subject === undefined ? task.subject_id : await subjectIdFor(tx, req.user.id, changes.subject),
                changes.title ?? task.title,
                changes.notes ?? task.notes,
                changes.dueDate === undefined ? task.due_date : changes.dueDate,
                changes.priority ?? task.priority,
                now(),
                task.id);
            if (changes.steps) await saveSteps(tx, task.id, changes.steps);
        });
        await sendPlanner(req, res);
    });

    // ---------- Focus sessions ----------
    api.post('/focus', async (req, res) => {
        const session = parse(schema.focus, req.body);
        const owned = async (table, id) => {
            if (id === null) return null;
            return (await db.get(`SELECT id FROM ${table} WHERE id = ? AND user_id = ?`, id, req.user.id))?.id ?? null;
        };
        // The same session sent twice (two open tabs, a retry) is only counted once.
        await db.run(`
            INSERT INTO focus_sessions (user_id, client_id, subject_id, task_id, minutes, completed_at)
            VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (user_id, client_id) DO NOTHING
        `, req.user.id, session.clientId, await owned('subjects', session.subjectId), await owned('tasks', session.taskId),
        session.minutes, new Date(session.completedAt).toISOString());
        res.status(201).json({ focus: await listFocus(req.user.id) });
    });

    api.use((req, res, next) => next(fail(404, 'Not found.')));

    // ---------- Web app ----------
    if (distPath && existsSync(join(distPath, 'index.html'))) {
        app.use(express.static(distPath));
        app.get('/{*path}', (req, res) => res.sendFile('index.html', { root: distPath }));
    }

    // Express recognises error handlers by their four arguments.
    app.use((error, req, res, _next) => {
        const status = error.status || 500;
        if (status >= 500) console.error(error);
        const message = error.type === 'entity.parse.failed' ? 'The request was not valid JSON.' : error.message;
        res.status(status).json({ error: status >= 500 ? 'Something went wrong on the server.' : message });
    });

    return app;
};
