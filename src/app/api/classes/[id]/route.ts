import { and, eq } from 'drizzle-orm';
import { classes } from '@/server/db/schema';
import { HttpError, userRoute } from '@/server/http';
import { checkCourse } from '@/server/workspace';
import { classInput } from '@/shared/types';

export const PATCH = userRoute({ body: classInput }, async ({ db, user, body, id }) => {
    await checkCourse(db, user.id, body.courseId);
    const [row] = await db.update(classes).set(body).where(and(eq(classes.id, id), eq(classes.userId, user.id))).returning({ id: classes.id });
    if (!row) throw new HttpError(404, 'This class no longer exists.');
});

export const DELETE = userRoute({}, async ({ db, user, id }) => {
    await db.delete(classes).where(and(eq(classes.id, id), eq(classes.userId, user.id)));
});
