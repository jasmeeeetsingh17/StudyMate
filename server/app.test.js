import { beforeEach, describe, expect, test } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { openTestDatabase } from './testing.js';

let db;
let app;
beforeEach(async () => {
    db = await openTestDatabase();
    app = createApp({ db, limitLogins: false });
});

const join = async (email = 'riya@example.com') => {
    const agent = request.agent(app);
    const response = await agent.post('/api/auth/signup').send({ name: 'Riya', email, password: 'study-hard' });
    expect(response.status).toBe(201);
    return agent;
};

describe('accounts', () => {
    test('signup, logout and login', async () => {
        const agent = await join();
        expect((await agent.get('/api/auth/me')).body.user).toMatchObject({ name: 'Riya', dailyGoal: 60 });
        await agent.post('/api/auth/logout').send({}).expect(204);
        await agent.get('/api/auth/me').expect(401);
        await agent.post('/api/auth/login').send({ email: 'RIYA@example.com', password: 'study-hard' }).expect(200);
        await agent.get('/api/auth/me').expect(200);
    });

    test('passwords are stored hashed and never returned', async () => {
        const agent = await join();
        expect((await db.get('SELECT password_hash FROM users')).password_hash).not.toContain('study-hard');
        expect(JSON.stringify((await agent.get('/api/auth/me')).body)).not.toContain('password');
    });

    test('the session cookie is out of reach of page scripts', async () => {
        const response = await request(app).post('/api/auth/signup').send({ name: 'A', email: 'a@b.co', password: 'study-hard' });
        expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly; SameSite=Lax/);
    });

    test('rejects bad details with a helpful message', async () => {
        await join();
        const post = (path, body) => request(app).post(path).send(body);
        expect((await post('/api/auth/signup', { name: 'X', email: 'riya@example.com', password: 'study-hard' })).status).toBe(409);
        expect((await post('/api/auth/signup', { name: 'X', email: 'x@example.com', password: 'short' })).body.error).toMatch(/8 characters/);
        expect((await post('/api/auth/signup', { name: 'X', email: 'nope', password: 'study-hard' })).body.error).toMatch(/valid email/);
        const wrong = await post('/api/auth/login', { email: 'riya@example.com', password: 'wrong' });
        const unknown = await post('/api/auth/login', { email: 'who@example.com', password: 'wrong' });
        expect([wrong.status, unknown.status]).toEqual([401, 401]);
        expect(wrong.body).toEqual(unknown.body);
    });

    test('repeated wrong passwords are blocked', async () => {
        const limited = createApp({ db });
        let status;
        for (let i = 0; i < 21; i += 1) {
            status = (await request(limited).post('/api/auth/login').send({ email: 'bad', password: 'x' })).status;
        }
        expect(status).toBe(429);
    });

    test('changing the password signs out other devices', async () => {
        const laptop = await join();
        const phone = request.agent(app);
        await phone.post('/api/auth/login').send({ email: 'riya@example.com', password: 'study-hard' });
        await laptop.post('/api/account/password').send({ currentPassword: 'nope', newPassword: 'even-harder' }).expect(403);
        await laptop.post('/api/account/password').send({ currentPassword: 'study-hard', newPassword: 'even-harder' }).expect(204);
        await laptop.get('/api/auth/me').expect(200);
        await phone.get('/api/auth/me').expect(401);
    });

    test('deleting the account needs the password and removes all data', async () => {
        const agent = await join();
        await agent.post('/api/tasks').send({ title: 'Lenses', subject: 'Physics', steps: [{ title: 'Read', done: false }] });
        await agent.delete('/api/account').send({ password: 'nope' }).expect(403);
        await agent.delete('/api/account').send({ password: 'study-hard' }).expect(204);
        for (const table of ['users', 'sessions', 'subjects', 'tasks', 'steps']) {
            expect((await db.get(`SELECT count(*) AS n FROM ${table}`)).n).toBe(0);
        }
    });

    test('form posts from other websites are refused', async () => {
        const agent = await join();
        await agent.post('/api/tasks').type('form').send({ title: 'forged' }).expect(415);
    });
});

describe('tasks', () => {
    test('needs a signed-in user', async () => {
        await request(app).get('/api/planner').expect(401);
        await request(app).post('/api/tasks').send({ title: 'x' }).expect(401);
    });

    test('creates subjects on the fly and reuses them whatever the case', async () => {
        const agent = await join();
        await agent.post('/api/tasks').send({ title: 'Lenses', subject: 'Physics' });
        const { body } = await agent.post('/api/tasks').send({ title: 'Heat', subject: 'physics' });
        expect(body.subjects).toHaveLength(1);
        expect(body.tasks.map((t) => t.subjectId)).toEqual([body.subjects[0].id, body.subjects[0].id]);
    });

    test('an edit changes only what was sent', async () => {
        const agent = await join();
        const created = await agent.post('/api/tasks').send({
            title: 'Lenses', subject: 'Physics', notes: 'ch. 4', dueDate: '2026-12-31', steps: [{ title: 'Read', done: true }],
        });
        await agent.post('/api/tasks/bulk').send({ ids: [created.body.id], action: 'complete' });
        const { body } = await agent.patch(`/api/tasks/${created.body.id}`).send({ title: 'Mirrors' });
        expect(body.tasks[0]).toMatchObject({
            title: 'Mirrors', notes: 'ch. 4', dueDate: '2026-12-31', completed: true, steps: [{ title: 'Read', done: true }],
        });
        const cleared = await agent.patch(`/api/tasks/${created.body.id}`).send({ dueDate: null, subject: '' });
        expect(cleared.body.tasks[0]).toMatchObject({ dueDate: null, subjectId: null });
    });

    test('bulk complete, delete and restore', async () => {
        const agent = await join();
        const a = (await agent.post('/api/tasks').send({ title: 'A' })).body.id;
        const b = (await agent.post('/api/tasks').send({ title: 'B' })).body.id;
        const bulk = async (ids, action) => (await agent.post('/api/tasks/bulk').send({ ids, action })).body.tasks;
        const first = (await bulk([a], 'complete'))[0].completedAt;
        const both = await bulk([a, b], 'complete');
        expect(both.every((t) => t.completed)).toBe(true);
        expect(both[0].completedAt).toBe(first);
        expect(await bulk([a, b], 'delete')).toEqual([]);
        expect(await bulk([a, b], 'restore')).toHaveLength(2);
    });

    test('rejects invalid tasks', async () => {
        const agent = await join();
        for (const body of [{ title: '  ' }, { title: 'x', dueDate: '2026-02-31' }, { title: 'x', priority: 'Huge' }]) {
            await agent.post('/api/tasks').send(body).expect(400);
        }
        expect((await agent.post('/api/tasks').send({})).body.error).toBe('Title is required.');
        await agent.patch('/api/tasks/999').send({ title: 'x' }).expect(404);
    });

    test('an import is all or nothing', async () => {
        const agent = await join();
        const good = { title: 'Old', subject: 'Maths', completedAt: '2025-10-01T10:00:00.000Z' };
        await agent.post('/api/tasks/import').send({ tasks: [good, { title: '' }] }).expect(400);
        expect((await agent.get('/api/planner')).body.tasks).toHaveLength(0);
        const { body } = await agent.post('/api/tasks/import').send({ tasks: [good] });
        expect(body.tasks[0]).toMatchObject({ title: 'Old', completed: true });
    });
});

test('nobody can read or change another student\'s data', async () => {
    const riya = await join();
    const sam = await join('sam@example.com');
    const { id, subjects } = (await riya.post('/api/tasks').send({ title: 'Private', subject: 'Physics' })).body;
    expect((await sam.get('/api/planner')).body).toEqual({ tasks: [], subjects: [], focus: [] });
    await sam.patch(`/api/tasks/${id}`).send({ title: 'Hacked' }).expect(404);
    await sam.post('/api/tasks/bulk').send({ ids: [id], action: 'delete' });
    await sam.patch(`/api/subjects/${subjects[0].id}`).send({ name: 'Hacked' }).expect(404);
    await sam.delete(`/api/subjects/${subjects[0].id}`).send({});
    const focus = await sam.post('/api/focus').send({
        clientId: 'x', minutes: 25, taskId: id, subjectId: subjects[0].id, completedAt: new Date().toISOString(),
    });
    expect(focus.body.focus[0]).toMatchObject({ taskId: null, subjectId: null });
    const { body } = await riya.get('/api/planner');
    expect(body.tasks[0].title).toBe('Private');
    expect(body.subjects[0].name).toBe('Physics');
});

test('changes made at the same moment are all saved', async () => {
    const agent = await join();
    const titles = Array.from({ length: 12 }, (_, i) => `Task ${i}`);
    const results = await Promise.all(titles.map((title) => agent.post('/api/tasks').send({ title, subject: 'Physics' })));
    expect(results.map((r) => r.status)).toEqual(titles.map(() => 201));
    const { tasks, subjects } = (await agent.get('/api/planner')).body;
    expect(tasks).toHaveLength(12);
    expect(subjects).toHaveLength(1);
});

describe('subjects and focus', () => {
    test('rename, recolour and delete a subject without losing its tasks', async () => {
        const agent = await join();
        await agent.post('/api/tasks').send({ title: 'A', subject: 'Maths' });
        const { body } = await agent.post('/api/tasks').send({ title: 'B', subject: 'Physics' });
        const maths = body.subjects.find((s) => s.name === 'Maths');
        await agent.patch(`/api/subjects/${maths.id}`).send({ name: 'PHYSICS' }).expect(409);
        const renamed = await agent.patch(`/api/subjects/${maths.id}`).send({ name: 'Algebra', color: 5 });
        expect(renamed.body.subjects).toContainEqual({ id: maths.id, name: 'Algebra', color: 5 });
        await agent.delete(`/api/subjects/${maths.id}`).send({});
        const after = (await agent.get('/api/planner')).body;
        expect(after.tasks.map((t) => t.title)).toEqual(['A', 'B']);
        expect(after.tasks[0].subjectId).toBeNull();
    });

    test('the same focus session is counted once', async () => {
        const agent = await join();
        const session = { clientId: 'abc', minutes: 25, completedAt: '2026-01-05T10:00:00.000Z' };
        await agent.post('/api/focus').send(session).expect(201);
        expect((await agent.post('/api/focus').send(session)).body.focus).toHaveLength(1);
        await agent.post('/api/focus').send({ ...session, clientId: 'd', minutes: 0 }).expect(400);
    });
});
