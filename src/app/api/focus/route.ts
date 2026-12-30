import { focus } from '@/server/db/schema';
import { userRoute } from '@/server/http';
import { loadTask } from '@/server/workspace';
import { focusInput } from '@/shared/types';

export const POST = userRoute({ body: focusInput }, async ({ db, user, body }) => {
    const task = body.taskId ? await loadTask(db, user.id, body.taskId).catch(() => null) : null;
    const session = { ...body, taskId: task?.id ?? null, courseId: task?.courseId ?? null };
    // The same session sent twice (two open tabs, a retry) is only counted once.
    const [row] = await db.insert(focus).values({ ...session, userId: user.id }).onConflictDoNothing().returning({ id: focus.id });
    return row ? { id: row.id, courseId: session.courseId, taskId: session.taskId, minutes: session.minutes, completedAt: session.completedAt } : { duplicate: true };
});
