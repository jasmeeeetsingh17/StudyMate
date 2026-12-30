import { NextResponse } from 'next/server';
import { COOKIE, deleteSession } from '@/server/auth';
import { publicRoute } from '@/server/http';

export const POST = publicRoute({}, async ({ req, db }) => {
    const token = req.cookies.get(COOKIE)?.value;
    if (token) await deleteSession(db, token);
    const response = NextResponse.json({ ok: true });
    response.cookies.delete(COOKIE);
    return response;
});
