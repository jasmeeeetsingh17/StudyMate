// Every entry runs once, in order, and is recorded in `migrations`. Never edit one that has shipped: add another.
// The first is what version 3 of StudyMate created, so databases from then carry on where they are.
export const MIGRATIONS: string[][] = [
    [
        `CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE,
            password_hash TEXT NOT NULL, daily_goal INTEGER NOT NULL DEFAULT 60, created_at TEXT NOT NULL)`,
        `CREATE TABLE IF NOT EXISTS sessions (
            token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires_at INTEGER NOT NULL)`,
        'CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id)',
        `CREATE TABLE IF NOT EXISTS subjects (
            id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL COLLATE NOCASE, color INTEGER NOT NULL CHECK (color BETWEEN 1 AND 8), UNIQUE (user_id, name))`,
        `CREATE TABLE IF NOT EXISTS tasks (
            id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL, title TEXT NOT NULL, notes TEXT NOT NULL DEFAULT '',
            due_date TEXT, priority TEXT NOT NULL CHECK (priority IN ('High', 'Medium', 'Low')),
            completed_at TEXT, deleted_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
        'CREATE INDEX IF NOT EXISTS tasks_user ON tasks(user_id)',
        'CREATE INDEX IF NOT EXISTS tasks_subject ON tasks(subject_id)',
        `CREATE TABLE IF NOT EXISTS steps (
            id INTEGER PRIMARY KEY, task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
            title TEXT NOT NULL, done INTEGER NOT NULL DEFAULT 0, position INTEGER NOT NULL)`,
        'CREATE INDEX IF NOT EXISTS steps_task ON steps(task_id)',
        `CREATE TABLE IF NOT EXISTS focus_sessions (
            id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, client_id TEXT NOT NULL,
            subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL, task_id INTEGER REFERENCES tasks(id) ON DELETE SET NULL,
            minutes INTEGER NOT NULL, completed_at TEXT NOT NULL, UNIQUE (user_id, client_id))`,
    ],
    [
        'ALTER TABLE users ADD COLUMN day_start INTEGER NOT NULL DEFAULT 480',
        'ALTER TABLE users ADD COLUMN day_end INTEGER NOT NULL DEFAULT 1320',
        'ALTER TABLE users ADD COLUMN is_demo INTEGER NOT NULL DEFAULT 0',
        "ALTER TABLE subjects ADD COLUMN code TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE tasks ADD COLUMN kind TEXT NOT NULL DEFAULT 'task'",
        'ALTER TABLE tasks ADD COLUMN planned_for TEXT',
        'ALTER TABLE tasks ADD COLUMN minutes INTEGER',
        `CREATE TABLE class_times (
            id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            subject_id INTEGER NOT NULL REFERENCES subjects(id) ON DELETE CASCADE, weekday INTEGER NOT NULL,
            start_minute INTEGER NOT NULL, end_minute INTEGER NOT NULL, place TEXT NOT NULL DEFAULT '')`,
        'CREATE INDEX class_times_user ON class_times(user_id)',
        `CREATE TABLE blocks (
            id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE, day TEXT NOT NULL,
            start_minute INTEGER NOT NULL, end_minute INTEGER NOT NULL)`,
        'CREATE INDEX blocks_user ON blocks(user_id)',
        'CREATE INDEX blocks_task ON blocks(task_id)',
        `CREATE TABLE notes (
            id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            subject_id INTEGER REFERENCES subjects(id) ON DELETE SET NULL, title TEXT NOT NULL DEFAULT '',
            content TEXT NOT NULL DEFAULT '', preview TEXT NOT NULL DEFAULT '', updated_at TEXT NOT NULL)`,
        'CREATE INDEX notes_user ON notes(user_id)',
        'CREATE TABLE attempts (key TEXT PRIMARY KEY, count REAL NOT NULL, reset_at INTEGER NOT NULL)',
    ],
];
