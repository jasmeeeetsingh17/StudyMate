import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';
import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, test } from 'vitest';
import { getDb, migrate, type Database } from '@/server/db';
import type { Workspace } from '@/shared/types';

type Handler = (req: NextRequest, args: { params: Promise<Record<string, string> | undefined> }) => Promise<Response>;
type Answer = { status: number; body: any; cookie: string }; // eslint-disable-line @typescript-eslint/no-explicit-any

const ROUTES: Record<string, () => Promise<Partial<Record<string, unknown>>>> = {
    'auth/signup': () => import('@/app/api/auth/signup/route'), 'auth/login': () => import('@/app/api/auth/login/route'),
    'auth/logout': () => import('@/app/api/auth/logout/route'), 'auth/demo': () => import('@/app/api/auth/demo/route'),
    account: () => import('@/app/api/account/route'), 'account/password': () => import('@/app/api/account/password/route'),
    workspace: () => import('@/app/api/workspace/route'), focus: () => import('@/app/api/focus/route'),
    courses: () => import('@/app/api/courses/route'), 'courses/:id': () => import('@/app/api/courses/[id]/route'),
    tasks: () => import('@/app/api/tasks/route'), 'tasks/:id': () => import('@/app/api/tasks/[id]/route'),
    classes: () => import('@/app/api/classes/route'), 'classes/:id': () => import('@/app/api/classes/[id]/route'),
    blocks: () => import('@/app/api/blocks/route'), 'blocks/:id': () => import('@/app/api/blocks/[id]/route'),
    notes: () => import('@/app/api/notes/route'), 'notes/:id': () => import('@/app/api/notes/[id]/route'),
};

const call = async (cookie: string, method: string, path: string, body?: unknown, type = 'application/json'): Promise<Answer> => {
    const id = /\/(\d+)$/.exec(path)?.[1];
    const route = await ROUTES[path.replace(/\/\d+$/, '/:id')]!();
    const req = new NextRequest(`http://localhost/api/${path}`, {
        method, headers: { cookie, 'content-type': type }, ...(method !== 'GET' && { body: JSON.stringify(body ?? {}) }),
    });
    const response = await (route[method] as Handler)(req, { params: Promise.resolve(id ? { id } : undefined) });
    return { status: response.status, body: await response.json(), cookie: response.headers.get('set-cookie') ?? '' };
};

class Student {
    cookie = '';
    async send(method: string, path: string, body?: unknown) {
        const answer = await call(this.cookie, method, path, body);
        if (answer.cookie) this.cookie = answer.cookie.split(';')[0]!;
        return answer;
    }
    async workspace() { return (await this.send('GET', 'workspace')).body as Workspace; }
}
const join_ = async (email = 'riya@example.com') => {
    const student = new Student();
    expect((await student.send('POST', 'auth/signup', { name: 'Riya', email, password: 'study-hard' })).status).toBe(200);
    return student;
};

let db: Database;
beforeEach(async () => {
    process.env.DATABASE_PATH = join(mkdtempSync(join(tmpdir(), 'studymate-')), 'test.db');
    delete process.env.TURSO_DATABASE_URL;
    delete (globalThis as { studymateDb?: unknown }).studymateDb;
    db = await getDb();
});

describe('accounts', () => {
    test('sign up, log out, log in', async () => {
        const riya = await join_();
        const before = riya.cookie;
        expect((await riya.workspace()).user).toMatchObject({ name: 'Riya', dailyGoal: 120, isDemo: false });
        await riya.send('POST', 'auth/logout');
        expect((await call(before, 'GET', 'workspace')).status).toBe(401);
        expect((await riya.send('POST', 'auth/login', { email: 'RIYA@example.com', password: 'study-hard' })).status).toBe(200);
        expect((await riya.workspace()).user.name).toBe('Riya');
    });

    test('bad details get a helpful answer and the cookie is private', async () => {
        const answer = await call('', 'POST', 'auth/signup', { name: 'A', email: 'a@b.co', password: 'study-hard' });
        expect(answer.cookie).toMatch(/HttpOnly/i);
        expect(answer.cookie).toMatch(/SameSite=lax/i);
        expect((await call('', 'POST', 'auth/signup', { name: 'A', email: 'A@b.co', password: 'study-hard' })).status).toBe(409);
        expect((await call('', 'POST', 'auth/signup', { name: 'A', email: 'x@b.co', password: 'short' })).body.error).toMatch(/8 characters/);
        const wrong = await call('', 'POST', 'auth/login', { email: 'a@b.co', password: 'nope' });
        const unknown = await call('', 'POST', 'auth/login', { email: 'who@b.co', password: 'nope' });
        expect([wrong.status, wrong.body]).toEqual([401, unknown.body]);
        expect((await call('', 'POST', 'auth/login', { email: 'a@b.co' }, 'text/plain')).status).toBe(415);
    });

    test('repeated wrong passwords are blocked', async () => {
        await db.run("INSERT INTO attempts VALUES ('login:local', 19, 99999999999999)");
        const attempt = () => call('', 'POST', 'auth/login', { email: 'a@b.co', password: 'nope' });
        expect((await attempt()).status).toBe(401);
        expect((await attempt()).status).toBe(429);
    });

    test('changing the password signs out other devices', async () => {
        const laptop = await join_();
        const phone = new Student();
        await phone.send('POST', 'auth/login', { email: 'riya@example.com', password: 'study-hard' });
        expect((await laptop.send('POST', 'account/password', { currentPassword: 'nope', newPassword: 'even-harder' })).status).toBe(403);
        expect((await laptop.send('POST', 'account/password', { currentPassword: 'study-hard', newPassword: 'even-harder' })).status).toBe(200);
        expect((await laptop.send('GET', 'workspace')).status).toBe(200);
        expect((await phone.send('GET', 'workspace')).status).toBe(401);
    });

    test('settings are checked', async () => {
        const riya = await join_();
        expect((await riya.send('PATCH', 'account', { dayStart: 420 })).body).toMatchObject({ dayStart: 420, dayEnd: 1320 });
        expect((await riya.send('PATCH', 'account', { dayEnd: 480 })).status).toBe(400);
    });

    test('a demo account is filled, can be deleted, and leaves nothing behind', async () => {
        const riya = await join_();
        const visitor = new Student();
        expect((await visitor.send('POST', 'auth/demo', { today: '2026-03-04' })).status).toBe(200);
        const space = await visitor.workspace();
        expect(space.user.isDemo).toBe(true);
        for (const list of [space.courses, space.tasks, space.classes, space.blocks, space.notes, space.focus]) expect(list.length).toBeGreaterThan(0);
        expect(space.tasks[0]!.steps).toHaveLength(3);
        await visitor.send('DELETE', 'account', {});
        for (const table of ['subjects', 'tasks', 'steps', 'class_times', 'blocks', 'notes', 'focus_sessions']) {
            expect((await db.$client.execute(`SELECT count(*) AS n FROM ${table}`)).rows[0]!.n).toBe(0);
        }
        expect((await riya.workspace()).user.name).toBe('Riya');
        expect((await riya.send('DELETE', 'account', { password: 'nope' })).status).toBe(403);
        expect((await riya.send('DELETE', 'account', { password: 'study-hard' })).status).toBe(200);
    });
});

describe('planning', () => {
    test('tasks: create, change, finish, delete and undo', async () => {
        const riya = await join_();
        const course = (await riya.send('POST', 'courses', { name: 'Physics' })).body;
        const { body: task } = await riya.send('POST', 'tasks', { title: 'Lenses', courseId: course.id, plannedFor: '2026-03-04', steps: [{ title: 'Read', done: false }] });
        expect(task).toMatchObject({ title: 'Lenses', kind: 'task', priority: 'Medium', plannedFor: '2026-03-04', completedAt: null, steps: [{ title: 'Read', done: false }] });
        const path = `tasks/${task.id}`;
        expect((await riya.send('PATCH', path, { completed: true, steps: [] })).body).toMatchObject({ steps: [], completedAt: expect.any(String) });
        await riya.send('POST', 'blocks', { taskId: task.id, day: '2026-03-04', start: 600, end: 660 });
        await riya.send('DELETE', path);
        expect(await riya.workspace()).toMatchObject({ tasks: [], blocks: [] });
        await riya.send('PATCH', path, { deleted: false });
        const space = await riya.workspace();
        expect([space.tasks.length, space.blocks.length]).toEqual([1, 1]);
        expect((await riya.send('POST', 'tasks', { title: ' ' })).body.error).toBe('Title is required.');
        expect((await riya.send('POST', 'tasks', { title: 'x', dueDate: '2026-02-31' })).status).toBe(400);
    });

    test('deleting a course keeps its tasks and notes', async () => {
        const riya = await join_();
        const { id: courseId } = (await riya.send('POST', 'courses', { name: 'Physics' })).body;
        expect((await riya.send('POST', 'courses', { name: 'physics' })).status).toBe(409);
        await riya.send('POST', 'tasks', { title: 'Lenses', courseId });
        await riya.send('POST', 'notes', { courseId });
        const lesson = { courseId, weekday: 0, start: 540, end: 600 };
        expect((await riya.send('POST', 'classes', lesson)).status).toBe(200);
        expect((await riya.send('POST', 'classes', { ...lesson, end: 500 })).status).toBe(400);
        await riya.send('DELETE', `courses/${courseId}`);
        expect(await riya.workspace()).toMatchObject({ courses: [], classes: [], tasks: [{ courseId: null }], notes: [{ courseId: null }] });
    });

    test('time blocks, notes and focus sessions', async () => {
        const riya = await join_();
        const { id: taskId } = (await riya.send('POST', 'tasks', { title: 'Lenses' })).body;
        const { id } = (await riya.send('POST', 'blocks', { taskId, day: '2026-03-04', start: 600, end: 660 })).body;
        expect((await riya.send('PATCH', `blocks/${id}`, { day: '2026-03-05', start: 700, end: 730 })).status).toBe(200);
        const note = (await riya.send('POST', 'notes', {})).body;
        await riya.send('PATCH', `notes/${note.id}`, { title: 'Optics', content: '<p>n</p>', preview: 'n' });
        expect((await riya.send('GET', `notes/${note.id}`)).body).toMatchObject({ title: 'Optics', content: '<p>n</p>' });
        const session = { clientId: 'a', taskId, minutes: 25, completedAt: '2026-03-04T10:00:00.000Z' };
        await riya.send('POST', 'focus', session);
        await riya.send('POST', 'focus', session);
        const space = await riya.workspace();
        expect(space.blocks).toEqual([{ id, taskId, day: '2026-03-05', start: 700, end: 730 }]);
        expect(space.focus).toHaveLength(1);
        expect(space.notes[0]).not.toHaveProperty('content');
    });

    test('one student cannot reach another student’s things', async () => {
        const riya = await join_();
        const sam = await join_('sam@example.com');
        const courseId = (await riya.send('POST', 'courses', { name: 'Physics' })).body.id;
        const taskId = (await riya.send('POST', 'tasks', { title: 'Lenses' })).body.id;
        const blockId = (await riya.send('POST', 'blocks', { taskId, day: '2026-03-04', start: 600, end: 660 })).body.id;
        const noteId = (await riya.send('POST', 'notes', {})).body.id;
        const classId = (await riya.send('POST', 'classes', { courseId, weekday: 0, start: 1, end: 2 })).body.id;
        const refused = await Promise.all([
            sam.send('PATCH', `courses/${courseId}`, { name: 'x' }), sam.send('PATCH', `tasks/${taskId}`, { title: 'x' }),
            sam.send('PATCH', `blocks/${blockId}`, { day: '2026-03-04', start: 1, end: 2 }), sam.send('PATCH', `notes/${noteId}`, { title: 'x' }),
            sam.send('GET', `notes/${noteId}`), sam.send('POST', 'tasks', { title: 'x', courseId }), sam.send('POST', 'blocks', { taskId, day: '2026-03-04', start: 1, end: 2 }),
            sam.send('POST', 'classes', { courseId, weekday: 0, start: 1, end: 2 }),
        ]);
        expect(refused.map((answer) => answer.status)).toEqual(Array(8).fill(404));
        for (const path of [`courses/${courseId}`, `tasks/${taskId}`, `blocks/${blockId}`, `notes/${noteId}`, `classes/${classId}`]) await sam.send('DELETE', path);
        const space = await riya.workspace();
        expect([space.courses, space.tasks, space.blocks, space.notes, space.classes].map((list) => list.length)).toEqual([1, 1, 1, 1, 1]);
    });
});

test('a database from version 3 keeps its data, and migrating twice changes nothing', async () => {
    const client = createClient({ url: pathToFileURL(join(mkdtempSync(join(tmpdir(), 'studymate-')), 'old.db')).href });
    await client.executeMultiple(`
        CREATE TABLE users (id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, daily_goal INTEGER NOT NULL DEFAULT 60, created_at TEXT NOT NULL);
        CREATE TABLE subjects (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, name TEXT NOT NULL COLLATE NOCASE, color INTEGER NOT NULL, UNIQUE (user_id, name));
        CREATE TABLE tasks (id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL, subject_id INTEGER, title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '', due_date TEXT, priority TEXT NOT NULL, completed_at TEXT, deleted_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
        INSERT INTO users VALUES (1, 'Riya', 'r@example.com', 'x', 45, '2026-01-01');
        INSERT INTO tasks VALUES (1, 1, NULL, 'Lenses', '', '2026-01-02', 'High', NULL, NULL, '2026-01-01', '2026-01-01');
    `);
    await migrate(client);
    await migrate(client);
    expect((await client.execute('SELECT * FROM users')).rows[0]).toMatchObject({ name: 'Riya', daily_goal: 45, day_start: 480 });
    expect((await client.execute('SELECT * FROM tasks')).rows[0]).toMatchObject({ title: 'Lenses', kind: 'task', planned_for: null });
    client.close();
});
