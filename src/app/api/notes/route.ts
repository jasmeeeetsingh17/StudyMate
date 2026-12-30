import { notes } from '@/server/db/schema';
import { userRoute } from '@/server/http';
import { checkCourse } from '@/server/workspace';
import { noteCreate } from '@/shared/types';

export const POST = userRoute({ body: noteCreate }, async ({ db, user, body }) => {
    await checkCourse(db, user.id, body.courseId);
    const updatedAt = new Date().toISOString();
    const [row] = await db.insert(notes).values({ ...body, userId: user.id, updatedAt }).returning({ id: notes.id });
    return { id: row?.id, courseId: body.courseId, title: '', preview: '', updatedAt };
});
