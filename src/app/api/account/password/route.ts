import { eq } from 'drizzle-orm';
import { createSession, hashPassword, verifyPassword } from '@/server/auth';
import { sessions, users } from '@/server/db/schema';
import { HttpError, clientIp, limitAttempts, userRoute, withSession } from '@/server/http';
import { passwordInput } from '@/shared/types';

export const POST = userRoute({ body: passwordInput }, async ({ req, db, user, body }) => {
    await limitAttempts(db, `password:${user.id}:${clientIp(req)}`, 20);
    if (!(await verifyPassword(body.currentPassword, user.passwordHash))) throw new HttpError(403, 'Your current password is incorrect.');
    // Sign out every device, then this one back in.
    await db.batch([
        db.update(users).set({ passwordHash: await hashPassword(body.newPassword) }).where(eq(users.id, user.id)),
        db.delete(sessions).where(eq(sessions.userId, user.id)),
    ]);
    return withSession(req, await createSession(db, user.id), { ok: true });
});
