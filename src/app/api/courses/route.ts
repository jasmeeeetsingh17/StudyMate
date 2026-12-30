import { eq } from 'drizzle-orm';
import { courses } from '@/server/db/schema';
import { HttpError, userRoute } from '@/server/http';
import { courseCreate } from '@/shared/types';

export const POST = userRoute({ body: courseCreate }, async ({ db, user, body }) => {
    const used = await db.select({ color: courses.color }).from(courses).where(eq(courses.userId, user.id));
    const count = (color: number) => used.filter((row) => row.color === color).length;
    const color = body.color ?? [1, 2, 7, 3, 5, 4, 6, 8].reduce((best, next) => (count(next) < count(best) ? next : best));
    const [course] = await db.insert(courses).values({ ...body, color, userId: user.id }).onConflictDoNothing().returning();
    if (!course) throw new HttpError(409, 'You already have a course with that name.');
    return { id: course.id, name: course.name, code: course.code, color: course.color };
});
