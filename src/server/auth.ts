import { createHash, randomBytes, scrypt, timingSafeEqual, type ScryptOptions } from 'node:crypto';
import { and, eq, gt, lt } from 'drizzle-orm';
import type { Database } from './db';
import { sessions, users, type User } from './db/schema';

export const COOKIE = 'studymate_session';
export const SESSION_SECONDS = 30 * 24 * 60 * 60;
const SCRYPT: ScryptOptions = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };

const derive = (password: string, salt: Buffer) => new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 32, SCRYPT, (error, key) => (error ? reject(error) : resolve(key)));
});

export const hashPassword = async (password: string) => {
    const salt = randomBytes(16);
    return `${salt.toString('hex')}:${(await derive(password, salt)).toString('hex')}`;
};

export const verifyPassword = async (password: string, stored: string) => {
    const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'));
    if (!salt || key?.length !== 32) return false;
    return timingSafeEqual(await derive(password, salt), key);
};

// Compared against when the email is unknown, so both cases take equally long.
let decoy: Promise<string> | undefined;
export const decoyHash = () => (decoy ??= hashPassword('no such account'));

// Only a hash of the token is stored, so a leaked database cannot be used to log in.
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export const createSession = async (db: Database, userId: number) => {
    const token = randomBytes(32).toString('base64url');
    await db.batch([
        db.delete(sessions).where(lt(sessions.expiresAt, Date.now())),
        db.insert(sessions).values({ tokenHash: hashToken(token), userId, expiresAt: Date.now() + SESSION_SECONDS * 1000 }),
    ]);
    return token;
};

export const deleteSession = (db: Database, token: string) => db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));

export const findUser = async (db: Database, token: string | undefined): Promise<User | null> => {
    if (!token) return null;
    const [row] = await db.select({ user: users }).from(sessions).innerJoin(users, eq(users.id, sessions.userId))
        .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, Date.now())));
    return row?.user ?? null;
};
