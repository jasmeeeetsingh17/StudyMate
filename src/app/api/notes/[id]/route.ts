import { and, eq } from 'drizzle-orm';
import { notes } from '@/server/db/schema';
import { HttpError, userRoute } from '@/server/http';
import { checkCourse } from '@/server/workspace';
import { noteUpdate } from '@/shared/types';

const columns = { id: notes.id, courseId: notes.courseId, title: notes.title, preview: notes.preview, updatedAt: notes.updatedAt };

export const GET = userRoute({}, async ({ db, user, id }) => {
    const [note] = await db.select({ ...columns, content: notes.content }).from(notes).where(and(eq(notes.id, id), eq(notes.userId, user.id)));
    if (!note) throw new HttpError(404, 'This note no longer exists.');
    return note;
});

export const PATCH = userRoute({ body: noteUpdate }, async ({ db, user, body, id }) => {
    await checkCourse(db, user.id, body.courseId);
    const [note] = await db.update(notes).set({ ...body, updatedAt: new Date().toISOString() }).where(and(eq(notes.id, id), eq(notes.userId, user.id))).returning(columns);
    if (!note) throw new HttpError(404, 'This note no longer exists.');
    return note;
});

export const DELETE = userRoute({}, async ({ db, user, id }) => {
    await db.delete(notes).where(and(eq(notes.id, id), eq(notes.userId, user.id)));
});
