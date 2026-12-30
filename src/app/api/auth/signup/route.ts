import { createSession, hashPassword } from '@/server/auth';
import { users } from '@/server/db/schema';
import { HttpError, clientIp, limitAttempts, publicRoute, withSession } from '@/server/http';
import { signupInput } from '@/shared/types';

export const POST = publicRoute({ body: signupInput }, async ({ req, db, body }) => {
    await limitAttempts(db, `signup:${clientIp(req)}`, 20);
    const [user] = await db.insert(users).values({
        name: body.name, email: body.email, passwordHash: await hashPassword(body.password), dailyGoal: 120, createdAt: new Date().toISOString(),
    }).onConflictDoNothing().returning({ id: users.id });
    if (!user) throw new HttpError(409, 'This email is already registered. Please log in instead.');
    return withSession(req, await createSession(db, user.id), { ok: true });
});
