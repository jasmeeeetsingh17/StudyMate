import { index, integer, real, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

export const users = sqliteTable('users', {
    id: integer('id').primaryKey(),
    name: text('name').notNull(),
    email: text('email').notNull(),
    passwordHash: text('password_hash').notNull(),
    dailyGoal: integer('daily_goal').notNull().default(120),
    dayStart: integer('day_start').notNull().default(480),
    dayEnd: integer('day_end').notNull().default(1320),
    isDemo: integer('is_demo', { mode: 'boolean' }).notNull().default(false),
    createdAt: text('created_at').notNull(),
});

export const sessions = sqliteTable('sessions', {
    tokenHash: text('token_hash').primaryKey(),
    userId: integer('user_id').notNull(),
    expiresAt: integer('expires_at').notNull(),
}, (t) => [index('sessions_user').on(t.userId)]);

// Shown as "courses". The table keeps the name it had in earlier versions.
export const courses = sqliteTable('subjects', {
    id: integer('id').primaryKey(),
    userId: integer('user_id').notNull(),
    name: text('name').notNull(),
    code: text('code').notNull().default(''),
    color: integer('color').notNull(),
}, (t) => [uniqueIndex('subjects_name').on(t.userId, t.name)]);

export const tasks = sqliteTable('tasks', {
    id: integer('id').primaryKey(),
    userId: integer('user_id').notNull(),
    courseId: integer('subject_id'),
    title: text('title').notNull(),
    notes: text('notes').notNull().default(''),
    kind: text('kind', { enum: ['task', 'assignment', 'reading', 'exam'] }).notNull().default('task'),
    dueDate: text('due_date'),
    plannedFor: text('planned_for'),
    minutes: integer('minutes'),
    priority: text('priority', { enum: ['High', 'Medium', 'Low'] }).notNull().default('Medium'),
    completedAt: text('completed_at'),
    deletedAt: text('deleted_at'),
    createdAt: text('created_at').notNull(),
    updatedAt: text('updated_at').notNull(),
}, (t) => [index('tasks_user').on(t.userId), index('tasks_subject').on(t.courseId)]);

export const steps = sqliteTable('steps', {
    id: integer('id').primaryKey(),
    taskId: integer('task_id').notNull(),
    title: text('title').notNull(),
    done: integer('done', { mode: 'boolean' }).notNull().default(false),
    position: integer('position').notNull(),
}, (t) => [index('steps_task').on(t.taskId)]);

// Times are minutes after midnight in the student's own time.
export const classes = sqliteTable('class_times', {
    id: integer('id').primaryKey(),
    userId: integer('user_id').notNull(),
    courseId: integer('subject_id').notNull(),
    weekday: integer('weekday').notNull(),
    start: integer('start_minute').notNull(),
    end: integer('end_minute').notNull(),
    place: text('place').notNull().default(''),
}, (t) => [index('class_times_user').on(t.userId)]);

export const blocks = sqliteTable('blocks', {
    id: integer('id').primaryKey(),
    userId: integer('user_id').notNull(),
    taskId: integer('task_id').notNull(),
    day: text('day').notNull(),
    start: integer('start_minute').notNull(),
    end: integer('end_minute').notNull(),
}, (t) => [index('blocks_user').on(t.userId), index('blocks_task').on(t.taskId)]);

export const notes = sqliteTable('notes', {
    id: integer('id').primaryKey(),
    userId: integer('user_id').notNull(),
    courseId: integer('subject_id'),
    title: text('title').notNull().default(''),
    content: text('content').notNull().default(''),
    preview: text('preview').notNull().default(''),
    updatedAt: text('updated_at').notNull(),
}, (t) => [index('notes_user').on(t.userId)]);

export const focus = sqliteTable('focus_sessions', {
    id: integer('id').primaryKey(),
    userId: integer('user_id').notNull(),
    clientId: text('client_id').notNull(),
    courseId: integer('subject_id'),
    taskId: integer('task_id'),
    minutes: integer('minutes').notNull(),
    completedAt: text('completed_at').notNull(),
}, (t) => [uniqueIndex('focus_client').on(t.userId, t.clientId)]);

export const attempts = sqliteTable('attempts', {
    key: text('key').primaryKey(),
    count: real('count').notNull(),
    resetAt: integer('reset_at').notNull(),
});

export type User = typeof users.$inferSelect;
