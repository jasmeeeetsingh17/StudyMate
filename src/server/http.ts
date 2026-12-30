import { NextResponse, type NextRequest } from 'next/server';
import { sql } from 'drizzle-orm';
import type { z } from 'zod';
import { COOKIE, SESSION_SECONDS, findUser } from './auth';
import { getDb, type Database } from './db';
import { attempts, type User } from './db/schema';

export class HttpError extends Error {
    constructor(public status: number, message: string) {
        super(message);
    }
}

type Context<Body, Who> = { req: NextRequest; db: Database; user: Who; body: Body; id: number };
type Options<Schema> = { body?: Schema };
// Addresses without a [part] have no params at all.
type RouteArgs = { params: Promise<Record<string, string | string[] | undefined> | undefined> };

const readBody = async <Schema extends z.ZodType>(req: NextRequest, schema: Schema): Promise<z.infer<Schema>> => {
    const json: unknown = await req.json().catch(() => { throw new HttpError(400, 'The request was not valid JSON.'); });
    const result = schema.safeParse(json);
    if (!result.success) throw new HttpError(400, result.error.issues[0]?.message ?? 'The request was not valid.');
    return result.data;
};

const handle = (work: (req: NextRequest, args: RouteArgs) => Promise<unknown>) =>
    async (req: NextRequest, args: RouteArgs): Promise<Response> => {
        try {
            // Browsers can't send JSON here from another website without permission, which blocks forged requests.
            if (req.method !== 'GET' && !req.headers.get('content-type')?.startsWith('application/json')) throw new HttpError(415, 'Send the request as JSON.');
            const result = await work(req, args);
            if (result instanceof Response) return result;
            return NextResponse.json(result ?? { ok: true }, { headers: { 'Cache-Control': 'no-store' } });
        } catch (error) {
            if (error instanceof HttpError) return NextResponse.json({ error: error.message }, { status: error.status });
            console.error(error);
            return NextResponse.json({ error: 'Something went wrong on the server.' }, { status: 500 });
        }
    };

export const publicRoute = <Schema extends z.ZodType = z.ZodType<undefined>>(
    options: Options<Schema>, work: (context: Context<z.infer<Schema>, null>) => Promise<unknown>,
) => handle(async (req) => {
    const body = options.body ? await readBody(req, options.body) : undefined;
    return work({ req, db: await getDb(), user: null, body: body as z.infer<Schema>, id: 0 });
});

// For signed-in students. `id` is the [id] part of the address.
export const userRoute = <Schema extends z.ZodType = z.ZodType<undefined>>(
    options: Options<Schema>, work: (context: Context<z.infer<Schema>, User>) => Promise<unknown>,
) => handle(async (req, { params }) => {
    const db = await getDb();
    const user = await findUser(db, req.cookies.get(COOKIE)?.value);
    if (!user) throw new HttpError(401, 'Please log in.');
    const body = options.body ? await readBody(req, options.body) : undefined;
    const id = Number((await params)?.id ?? 0);
    if (!Number.isSafeInteger(id)) throw new HttpError(404, 'Not found.');
    return work({ req, db, user, body: body as z.infer<Schema>, id });
});

export const withSession = (req: NextRequest, token: string, data: unknown) => {
    const response = NextResponse.json(data);
    const secure = (req.headers.get('x-forwarded-proto') ?? req.nextUrl.protocol).startsWith('https');
    response.cookies.set(COOKIE, token, { httpOnly: true, sameSite: 'lax', secure, path: '/', maxAge: SESSION_SECONDS });
    return response;
};

export const clientIp = (req: NextRequest) => req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';

// Kept in the database, because each request may reach a different server.
export const limitAttempts = async (db: Database, key: string, max: number, minutes = 15) => {
    const time = Date.now();
    const resetAt = time + minutes * 60_000;
    const [row] = await db.insert(attempts).values({ key, count: 1, resetAt }).onConflictDoUpdate({
        target: attempts.key,
        set: {
            count: sql`CASE WHEN ${attempts.resetAt} < ${time} THEN 1 ELSE ${attempts.count} + 1 END`,
            resetAt: sql`CASE WHEN ${attempts.resetAt} < ${time} THEN ${resetAt} ELSE ${attempts.resetAt} END`,
        },
    }).returning();
    if (row && row.count > max) throw new HttpError(429, 'Too many attempts. Please try again in a few minutes.');
};
