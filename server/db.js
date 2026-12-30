import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient } from '@libsql/client';

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    daily_goal INTEGER NOT NULL DEFAULT 60,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS subjects (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name TEXT NOT NULL COLLATE NOCASE,
    color INTEGER NOT NULL CHECK (color BETWEEN 1 AND 8),
    UNIQUE (user_id, name)
);
CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    due_date TEXT,
    priority TEXT NOT NULL CHECK (priority IN ('High', 'Medium', 'Low')),
    completed_at TEXT,
    deleted_at TEXT,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS tasks_user ON tasks(user_id);
CREATE INDEX IF NOT EXISTS tasks_subject ON tasks(subject_id);
CREATE TABLE IF NOT EXISTS steps (
    id INTEGER PRIMARY KEY,
    task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    done INTEGER NOT NULL DEFAULT 0,
    position INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS steps_task ON steps(task_id);
CREATE TABLE IF NOT EXISTS focus_sessions (
    id INTEGER PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    client_id TEXT NOT NULL,
    subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL,
    task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
    minutes INTEGER NOT NULL,
    completed_at TEXT NOT NULL,
    UNIQUE (user_id, client_id)
);
`;

const queries = (target) => {
    const all = async (sql, ...args) => (await target.execute({ sql, args })).rows;
    return { all, get: async (...query) => (await all(...query))[0], run: all };
};

// Opens a database file on this computer, or a hosted libSQL database when `url` is given.
export const openDatabase = async ({ path, url, authToken }) => {
    if (path) mkdirSync(dirname(path), { recursive: true });
    const client = createClient({ url: url || pathToFileURL(path).href, authToken });
    await client.executeMultiple(SCHEMA);

    // One transaction at a time, because a database file only allows a single writer.
    let last = Promise.resolve();
    const transaction = (work) => {
        const job = last.then(async () => {
            const tx = await client.transaction('write');
            try {
                const result = await work({
                    ...queries(tx),
                    batch: (statements) => tx.batch(statements.map(([sql, ...args]) => ({ sql, args }))),
                });
                await tx.commit();
                return result;
            } finally {
                tx.close(); // rolls back unless it was committed
            }
        });
        last = job.catch(() => {});
        return job;
    };

    return { ...queries(client), transaction, close: () => client.close() };
};
