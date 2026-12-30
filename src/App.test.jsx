// These tests run the real screens against the real API and a temporary database.
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import toast from 'react-hot-toast';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import App from './App';
import { addDays, toDayKey } from './utils/dates';

// The server is loaded by Node itself, because this file is bundled for the browser.
const load = createRequire(join(process.cwd(), 'package.json'));
const request = load('supertest');
const { createApp } = load('./server/app.js');
const { openTestDatabase } = load('./server/testing.js');

let agent;
const planner = async () => (await agent.get('/api/planner')).body;
const inDays = (days) => toDayKey(addDays(new Date(), days));

beforeEach(async () => {
    localStorage.clear();
    agent = request.agent(createApp({ db: await openTestDatabase(), limitLogins: false }));
    vi.stubGlobal('fetch', async (path, { method = 'GET', body } = {}) => {
        const call = agent[method.toLowerCase()](path);
        const response = await (body ? call.type('json').send(body) : call);
        return { ok: response.status < 400, status: response.status, json: async () => response.body };
    });
});
afterEach(() => {
    act(() => toast.remove());
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

const openApp = (path = '/') => render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
const signIn = () => agent.post('/api/auth/signup').send({ name: 'Riya', email: 'riya@example.com', password: 'study-hard' });
const add = async (task) => (await agent.post('/api/tasks').send(task)).body.id;

test('sign up, see the empty planner, log out and back in', async () => {
    const user = userEvent.setup();
    openApp();
    await user.click(await screen.findByRole('link', { name: 'Create an account' }));
    await user.type(screen.getByLabelText('Name'), 'Riya');
    await user.type(screen.getByLabelText('Email'), 'riya@example.com');
    await user.type(screen.getByLabelText('Password'), 'study-hard');
    await user.click(screen.getByRole('button', { name: 'Create account' }));
    expect(await screen.findByRole('heading', { name: /Good .*, Riya/ })).toBeInTheDocument();
    expect(await screen.findByText(/Your planner is empty/)).toBeInTheDocument();

    await user.click(screen.getAllByRole('link', { name: /settings/ })[0]);
    await user.click(await screen.findByRole('button', { name: 'Log out' }));
    await user.type(await screen.findByLabelText('Email'), 'riya@example.com');
    await user.type(screen.getByLabelText('Password'), 'wrong-one');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByText('Incorrect email or password.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Password'));
    await user.type(screen.getByLabelText('Password'), 'study-hard');
    await user.click(screen.getByRole('button', { name: 'Log in' }));
    expect(await screen.findByRole('heading', { name: /Riya/ })).toBeInTheDocument();
});

test('quick add previews and saves the task', async () => {
    await signIn();
    const user = userEvent.setup();
    openApp();
    await user.type(await screen.findByLabelText('Quick add a task'), 'physics revise optics tomorrow urgent');
    expect(screen.getByText(/Physics · Due tomorrow · High priority/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add task' }));
    expect(await screen.findByRole('checkbox', { name: 'Done: Revise optics' })).toBeInTheDocument();
    expect((await planner()).tasks[0]).toMatchObject({ title: 'Revise optics', dueDate: inDays(1), priority: 'High' });
});

test('editing a finished task keeps it finished and saves steps', async () => {
    await signIn();
    const id = await add({ title: 'Lenses', subject: 'Physics' });
    await agent.post('/api/tasks/bulk').send({ ids: [id], action: 'complete' });
    const user = userEvent.setup();
    openApp('/tasks');
    await user.click(await screen.findByRole('button', { name: /^Done 1/ }));
    await user.click(screen.getByText('Lenses'));
    const dialog = within(screen.getByRole('dialog', { name: 'Edit task' }));
    await user.clear(dialog.getByLabelText('Title'));
    await user.type(dialog.getByLabelText('Title'), 'Mirrors');
    await user.type(dialog.getByLabelText('New step'), 'Read chapter 4{Enter}');
    await user.click(dialog.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect((await planner()).tasks[0]).toMatchObject({
        title: 'Mirrors', completed: true, steps: [{ title: 'Read chapter 4', done: false }],
    });
});

test('a task needs a title', async () => {
    await signIn();
    const user = userEvent.setup();
    openApp();
    await screen.findByLabelText('Quick add a task');
    await user.keyboard('n');
    const dialog = within(await screen.findByRole('dialog', { name: 'New task' }));
    await user.click(dialog.getByRole('button', { name: 'Add task' }));
    expect(dialog.getByRole('alert')).toHaveTextContent('Give the task a title.');
    expect((await planner()).tasks).toHaveLength(0);
});

test('deleting can be undone', async () => {
    await signIn();
    await add({ title: 'Lenses' });
    const user = userEvent.setup();
    openApp('/tasks');
    await user.click(await screen.findByText('Lenses'));
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await user.click(await screen.findByRole('button', { name: 'Undo' }));
    expect(await screen.findByText('Lenses')).toBeInTheDocument();
    expect((await planner()).tasks).toHaveLength(1);
});

test('bulk delete leaves tasks hidden by the search alone', async () => {
    await signIn();
    await add({ title: 'Lenses' });
    await add({ title: 'Heat' });
    const user = userEvent.setup();
    openApp('/tasks');
    await user.click(await screen.findByRole('button', { name: 'Select' }));
    await user.click(screen.getByRole('button', { name: 'Select all' }));
    await user.type(screen.getByLabelText('Search tasks'), 'heat');
    expect(screen.getByText('1 selected')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(async () => expect((await planner()).tasks.map((t) => t.title)).toEqual(['Lenses']));
});

test('a change that fails to save is reported and rolled back', async () => {
    await signIn();
    await add({ title: 'Lenses', dueDate: inDays(0) });
    openApp();
    const box = await screen.findByRole('checkbox', { name: 'Done: Lenses' });
    const working = globalThis.fetch;
    vi.stubGlobal('fetch', (path, options) => (options?.method === 'POST' ? Promise.reject(new Error('offline')) : working(path, options)));
    fireEvent.click(box);
    expect(await screen.findByText(/Could not reach StudyMate/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Done: Lenses' })).not.toBeChecked());
});

test('the calendar shows a day and adds a task to it', async () => {
    await signIn();
    await add({ title: 'Lenses', dueDate: inDays(0) });
    const user = userEvent.setup();
    openApp('/calendar');
    expect(await screen.findByRole('button', { name: /, 1 task$/ })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Add a task for this day' }));
    expect(screen.getByLabelText('Due date')).toHaveValue(inDays(0));
});

test('a finished focus session is saved once and counted', async () => {
    await signIn();
    const taskId = await add({ title: 'Lenses', subject: 'Physics' });
    openApp('/focus');
    fireEvent.change(await screen.findByLabelText('Working on'), { target: { value: String(taskId) } });
    const start = Date.now();
    const clock = vi.spyOn(Date, 'now').mockReturnValue(start);
    fireEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(screen.getByRole('timer')).toHaveTextContent('25:00');
    clock.mockReturnValue(start + 25 * 60 * 1000);
    await waitFor(() => expect(screen.getByRole('timer')).toHaveTextContent('05:00'));
    clock.mockRestore();
    expect(await screen.findByText('25 min', { selector: 'li span' })).toBeInTheDocument();
    const { focus, subjects } = await planner();
    expect(focus).toHaveLength(1);
    expect(focus[0]).toMatchObject({ minutes: 25, taskId, subjectId: subjects[0].id });
});

test('progress charts have a text value for every day', async () => {
    await signIn();
    await agent.post('/api/focus').send({ clientId: 'a', minutes: 40, completedAt: new Date().toISOString() });
    openApp('/progress');
    expect(await screen.findByText('1-day streak, nothing overdue')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: /: 40 min$/ })).toHaveLength(1);
});

test('tasks from the old version can be imported', async () => {
    await signIn();
    localStorage.setItem('tasks_abc', JSON.stringify([
        { id: 1, subject: 'Physics', topic: 'Lenses', title: 'Physics - Lenses', dueDate: '2025-11-02', priority: 'High', completed: true, completedAt: '2025-11-01T08:00:00.000Z' },
        { id: 2, subject: 'Art', topic: 'Sketch', dueDate: '', completed: false },
    ]));
    const user = userEvent.setup();
    openApp('/settings');
    await user.click(await screen.findByRole('button', { name: 'Import' }));
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Import' })).not.toBeInTheDocument());
    const { tasks } = await planner();
    expect(tasks).toHaveLength(2);
    expect(tasks[0]).toMatchObject({ title: 'Lenses', dueDate: '2025-11-02', completed: true });
    expect(localStorage.getItem('tasks_abc')).not.toBeNull();
});
