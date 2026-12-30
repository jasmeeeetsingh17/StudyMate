import { tasks } from '@/server/db/schema';
import { userRoute } from '@/server/http';
import { checkCourse, loadTask, saveSteps } from '@/server/workspace';
import { taskCreate } from '@/shared/types';

export const POST = userRoute({ body: taskCreate }, async ({ db, user, body: { steps = [], ...task } }) => {
    await checkCourse(db, user.id, task.courseId);
    const now = new Date().toISOString();
    const [row] = await db.insert(tasks).values({ ...task, userId: user.id, createdAt: now, updatedAt: now }).returning({ id: tasks.id });
    if (!row) throw new Error('The task was not created.');
    if (steps.length) await saveSteps(db, row.id, steps);
    return loadTask(db, user.id, row.id);
});
