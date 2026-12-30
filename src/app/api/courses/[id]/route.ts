import { and, eq, ne } from 'drizzle-orm';
import { classes, courses, focus, notes, tasks } from '@/server/db/schema';
import { HttpError, userRoute } from '@/server/http';
import { courseInput } from '@/shared/types';

export const PATCH = userRoute({ body: courseInput.partial() }, async ({ db, user, body, id }) => {
    if (body.name) {
        const [clash] = await db.select({ id: courses.id }).from(courses).where(and(eq(courses.userId, user.id), eq(courses.name, body.name), ne(courses.id, id)));
        if (clash) throw new HttpError(409, 'You already have a course with that name.');
    }
    if (Object.keys(body).length === 0) return { ok: true };
    const [course] = await db.update(courses).set(body).where(and(eq(courses.id, id), eq(courses.userId, user.id))).returning({ id: courses.id });
    if (!course) throw new HttpError(404, 'This course no longer exists.');
    return { ok: true };
});

// Tasks, notes and focus time stay, without a course. Class times go with it.
export const DELETE = userRoute({}, async ({ db, user, id }) => {
    await db.batch([
        db.update(tasks).set({ courseId: null }).where(and(eq(tasks.courseId, id), eq(tasks.userId, user.id))),
        db.update(notes).set({ courseId: null }).where(and(eq(notes.courseId, id), eq(notes.userId, user.id))),
        db.update(focus).set({ courseId: null }).where(and(eq(focus.courseId, id), eq(focus.userId, user.id))),
        db.delete(classes).where(and(eq(classes.courseId, id), eq(classes.userId, user.id))),
        db.delete(courses).where(and(eq(courses.id, id), eq(courses.userId, user.id))),
    ]);
});
