import { blocks } from '@/server/db/schema';
import { userRoute } from '@/server/http';
import { loadTask } from '@/server/workspace';
import { blockCreate } from '@/shared/types';

export const POST = userRoute({ body: blockCreate }, async ({ db, user, body }) => {
    await loadTask(db, user.id, body.taskId);
    const [row] = await db.insert(blocks).values({ ...body, userId: user.id }).returning({ id: blocks.id });
    return { ...body, id: row?.id };
});
