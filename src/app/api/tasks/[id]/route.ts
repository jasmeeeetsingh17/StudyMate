import { and, eq } from 'drizzle-orm';
import { tasks } from '@/server/db/schema';
import { HttpError, userRoute } from '@/server/http';
import { checkCourse, loadTask, purgeDeletedTasks, saveSteps } from '@/server/workspace';
import { taskUpdate } from '@/shared/types';

export const PATCH = userRoute({ body: taskUpdate }, async ({ db, user, body: { steps, completed, deleted, ...changes }, id }) => {
    await checkCourse(db, user.id, changes.courseId);
    const now = new Date().toISOString();
    const [row] = await db.update(tasks).set({
        ...changes,
        ...(completed !== undefined && { completedAt: completed ? now : null }),
        ...(deleted === false && { deletedAt: null }),
        updatedAt: now,
    }).where(and(eq(tasks.id, id), eq(tasks.userId, user.id))).returning({ id: tasks.id });
    if (!row) throw new HttpError(404, 'This task no longer exists.');
    if (steps) await saveSteps(db, id, steps);
    return loadTask(db, user.id, id);
});

export const DELETE = userRoute({}, async ({ db, user, id }) => {
    await db.update(tasks).set({ deletedAt: new Date().toISOString() }).where(and(eq(tasks.id, id), eq(tasks.userId, user.id)));
    await purgeDeletedTasks(db, user.id);
});
