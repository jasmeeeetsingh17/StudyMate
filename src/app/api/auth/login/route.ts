import { eq } from 'drizzle-orm';
import { createSession, decoyHash, verifyPassword } from '@/server/auth';
import { attempts, users } from '@/server/db/schema';
import { HttpError, clientIp, limitAttempts, publicRoute, withSession } from '@/server/http';
import { loginInput } from '@/shared/types';

export const POST = publicRoute({ body: loginInput }, async ({ req, db, body }) => {
    const key = `login:${clientIp(req)}`;
    await limitAttempts(db, key, 20);
    const [user] = await db.select().from(users).where(eq(users.email, body.email));
    const matches = await verifyPassword(body.password, user?.passwordHash ?? await decoyHash());
    if (!user || !matches) throw new HttpError(401, 'Incorrect email or password.');
    await db.delete(attempts).where(eq(attempts.key, key));
    return withSession(req, await createSession(db, user.id), { ok: true });
});
