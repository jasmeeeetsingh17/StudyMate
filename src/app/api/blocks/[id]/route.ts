import { and, eq } from 'drizzle-orm';
import { blocks } from '@/server/db/schema';
import { HttpError, userRoute } from '@/server/http';
import { blockUpdate } from '@/shared/types';

export const PATCH = userRoute({ body: blockUpdate }, async ({ db, user, body, id }) => {
    const [row] = await db.update(blocks).set(body).where(and(eq(blocks.id, id), eq(blocks.userId, user.id))).returning({ id: blocks.id });
    if (!row) throw new HttpError(404, 'This time block no longer exists.');
});

export const DELETE = userRoute({}, async ({ db, user, id }) => {
    await db.delete(blocks).where(and(eq(blocks.id, id), eq(blocks.userId, user.id)));
});
