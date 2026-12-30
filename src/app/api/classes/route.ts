import { classes } from '@/server/db/schema';
import { userRoute } from '@/server/http';
import { checkCourse } from '@/server/workspace';
import { classInput } from '@/shared/types';

export const POST = userRoute({ body: classInput }, async ({ db, user, body }) => {
    await checkCourse(db, user.id, body.courseId);
    const [row] = await db.insert(classes).values({ ...body, userId: user.id }).returning({ id: classes.id });
    return { ...body, id: row?.id };
});
