import { NextResponse } from 'next/server';
import { eq } from 'drizzle-orm';
import { COOKIE, verifyPassword } from '@/server/auth';
import { users } from '@/server/db/schema';
import { HttpError, clientIp, limitAttempts, userRoute } from '@/server/http';
import { deleteUsers, publicUser } from '@/server/workspace';
import { accountInput, deleteAccountInput } from '@/shared/types';

export const PATCH = userRoute({ body: accountInput }, async ({ db, user, body }) => {
    const next = { ...user, ...body };
    if (next.dayEnd - next.dayStart < 120) throw new HttpError(400, 'Your day must be at least two hours long.');
    await db.update(users).set({ name: next.name, dailyGoal: next.dailyGoal, dayStart: next.dayStart, dayEnd: next.dayEnd }).where(eq(users.id, user.id));
    return publicUser(next);
});

export const DELETE = userRoute({ body: deleteAccountInput }, async ({ req, db, user, body }) => {
    await limitAttempts(db, `password:${user.id}:${clientIp(req)}`, 20);
    // Nobody knows a demo account's password.
    if (!user.isDemo && !(await verifyPassword(body.password, user.passwordHash))) throw new HttpError(403, 'Your password is incorrect.');
    await deleteUsers(db, eq(users.id, user.id));
    const response = NextResponse.json({ ok: true });
    response.cookies.delete(COOKIE);
    return response;
});
