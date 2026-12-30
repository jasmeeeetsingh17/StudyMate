import { and, asc, desc, eq, inArray, isNull, lt, sql, type SQL } from 'drizzle-orm';
import type { Account, Task, Workspace } from '@/shared/types';
import type { Database } from './db';
import { blocks, classes, courses, focus, notes, sessions, steps, tasks, users, type User } from './db/schema';
import { HttpError } from './http';

export const publicUser = ({ id, name, email, dailyGoal, dayStart, dayEnd, isDemo }: User): Account =>
    ({ id, name, email, dailyGoal, dayStart, dayEnd, isDemo });

const taskColumns = {
    id: tasks.id, courseId: tasks.courseId, title: tasks.title, notes: tasks.notes, kind: tasks.kind, dueDate: tasks.dueDate,
    plannedFor: tasks.plannedFor, minutes: tasks.minutes, priority: tasks.priority, completedAt: tasks.completedAt, createdAt: tasks.createdAt,
};

const loadTasks = async (db: Database, where: SQL | undefined): Promise<Task[]> => {
    const match = and(where, isNull(tasks.deletedAt));
    const [rows, allSteps] = await db.batch([
        db.select(taskColumns).from(tasks).where(match).orderBy(asc(tasks.id)),
        db.select({ taskId: steps.taskId, title: steps.title, done: steps.done }).from(steps)
            .innerJoin(tasks, eq(tasks.id, steps.taskId)).where(match).orderBy(asc(steps.position)),
    ]);
    const byTask = Map.groupBy(allSteps, (step) => step.taskId);
    return rows.map((task) => ({ ...task, steps: (byTask.get(task.id) ?? []).map(({ title, done }) => ({ title, done })) }));
};

export const loadTask = async (db: Database, userId: number, id: number) => {
    const [task] = await loadTasks(db, and(eq(tasks.userId, userId), eq(tasks.id, id)));
    if (!task) throw new HttpError(404, 'This task no longer exists.');
    return task;
};

export const loadWorkspace = async (db: Database, user: User): Promise<Workspace> => {
    const [allTasks, [courseRows, classRows, blockRows, noteRows, focusRows]] = await Promise.all([
        loadTasks(db, eq(tasks.userId, user.id)),
        db.batch([
            db.select({ id: courses.id, name: courses.name, code: courses.code, color: courses.color }).from(courses).where(eq(courses.userId, user.id)).orderBy(asc(courses.name)),
            db.select({ id: classes.id, courseId: classes.courseId, weekday: classes.weekday, start: classes.start, end: classes.end, place: classes.place }).from(classes).where(eq(classes.userId, user.id)).orderBy(asc(classes.weekday), asc(classes.start)),
            db.select({ id: blocks.id, taskId: blocks.taskId, day: blocks.day, start: blocks.start, end: blocks.end }).from(blocks)
                .innerJoin(tasks, eq(tasks.id, blocks.taskId)).where(and(eq(blocks.userId, user.id), isNull(tasks.deletedAt))),
            db.select({ id: notes.id, courseId: notes.courseId, title: notes.title, preview: notes.preview, updatedAt: notes.updatedAt }).from(notes).where(eq(notes.userId, user.id)).orderBy(desc(notes.updatedAt)),
            db.select({ id: focus.id, courseId: focus.courseId, taskId: focus.taskId, minutes: focus.minutes, completedAt: focus.completedAt }).from(focus).where(eq(focus.userId, user.id)).orderBy(asc(focus.completedAt)),
        ]),
    ]);
    return { user: publicUser(user), courses: courseRows, tasks: allTasks, classes: classRows, blocks: blockRows, notes: noteRows, focus: focusRows };
};

// Ids sent by the browser are only trusted once they turn out to be the student's own.
export const checkCourse = async (db: Database, userId: number, id: number | null | undefined) => {
    if (!id) return;
    const [row] = await db.select({ id: courses.id }).from(courses).where(and(eq(courses.id, id), eq(courses.userId, userId)));
    if (!row) throw new HttpError(404, 'This course no longer exists.');
};

export const saveSteps = (db: Database, taskId: number, list: Task['steps']) => {
    const clear = db.delete(steps).where(eq(steps.taskId, taskId));
    return list.length
        ? db.batch([clear, db.insert(steps).values(list.map((step, position) => ({ ...step, taskId, position })))])
        : clear;
};

// Deleted tasks are kept for a day so Undo works.
export const purgeDeletedTasks = async (db: Database, userId: number) => {
    const old = db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.userId, userId), lt(tasks.deletedAt, new Date(Date.now() - 86_400_000).toISOString())));
    await db.batch([
        db.delete(steps).where(inArray(steps.taskId, old)),
        db.delete(blocks).where(inArray(blocks.taskId, old)),
        db.update(focus).set({ taskId: null }).where(inArray(focus.taskId, old)),
        db.delete(tasks).where(inArray(tasks.id, old)),
    ]);
};

// Spelled out rather than left to foreign keys, which not every host enforces.
export const deleteUsers = async (db: Database, which: SQL) => {
    const ids = db.select({ id: users.id }).from(users).where(which);
    await db.batch([
        db.delete(steps).where(inArray(steps.taskId, db.select({ id: tasks.id }).from(tasks).where(inArray(tasks.userId, ids)))),
        db.delete(blocks).where(inArray(blocks.userId, ids)),
        db.delete(focus).where(inArray(focus.userId, ids)),
        db.delete(notes).where(inArray(notes.userId, ids)),
        db.delete(classes).where(inArray(classes.userId, ids)),
        db.delete(tasks).where(inArray(tasks.userId, ids)),
        db.delete(courses).where(inArray(courses.userId, ids)),
        db.delete(sessions).where(inArray(sessions.userId, ids)),
        db.delete(users).where(which),
    ]);
};

export const oldDemos = () => and(eq(users.isDemo, true), lt(users.createdAt, new Date(Date.now() - 86_400_000).toISOString())) ?? sql`0`;
