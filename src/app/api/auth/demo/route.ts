import { randomBytes } from 'node:crypto';
import { createSession, hashPassword } from '@/server/auth';
import { users } from '@/server/db/schema';
import { seedDemo } from '@/server/demo';
import { clientIp, limitAttempts, publicRoute, withSession } from '@/server/http';
import { deleteUsers, oldDemos } from '@/server/workspace';
import { demoInput } from '@/shared/types';

// A private account filled with sample data. Accounts older than a day are removed when the next one is made.
export const POST = publicRoute({ body: demoInput }, async ({ req, db, body }) => {
    await limitAttempts(db, `demo:${clientIp(req)}`, 10, 60);
    await deleteUsers(db, oldDemos());
    const name = randomBytes(12).toString('hex');
    const [user] = await db.insert(users).values({
        name: 'Alex', email: `${name}@demo.invalid`, passwordHash: await hashPassword(randomBytes(24).toString('hex')),
        dailyGoal: 120, isDemo: true, createdAt: new Date().toISOString(),
    }).returning({ id: users.id });
    if (!user) throw new Error('The demo account was not created.');
    await seedDemo(db, user.id, body.today);
    return withSession(req, await createSession(db, user.id), { ok: true });
});
