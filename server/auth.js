import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scryptAsync = promisify(scrypt);
const SCRYPT = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const COOKIE = 'studymate_session';
const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

export const hashPassword = async (password) => {
    const salt = randomBytes(16);
    const key = await scryptAsync(password, salt, 32, SCRYPT);
    return `${salt.toString('hex')}:${key.toString('hex')}`;
};

export const verifyPassword = async (password, stored) => {
    const [salt, key] = stored.split(':').map((part) => Buffer.from(part, 'hex'));
    return timingSafeEqual(await scryptAsync(password, salt, 32, SCRYPT), key);
};

// Only a hash of the token is stored, so a leaked database cannot be used to log in.
const hashToken = (token) => createHash('sha256').update(token).digest('hex');

const readToken = (req) => {
    for (const part of (req.headers.cookie || '').split(';')) {
        const [name, value] = part.trim().split('=');
        if (name === COOKIE) return value;
    }
    return null;
};

const cookieOptions = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

export const startSession = (db, req, res, userId) => {
    const token = randomBytes(32).toString('base64url');
    db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
    db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)')
        .run(hashToken(token), userId, Date.now() + SESSION_MS);
    res.cookie(COOKIE, token, { ...cookieOptions(req), maxAge: SESSION_MS });
};

export const endSession = (db, req, res) => {
    const token = readToken(req);
    if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    res.clearCookie(COOKIE, cookieOptions(req));
};

export const requireUser = (db) => (req, res, next) => {
    const token = readToken(req);
    const user = token && db.prepare(`
        SELECT users.* FROM sessions JOIN users ON users.id = sessions.user_id
        WHERE token_hash = ? AND expires_at > ?
    `).get(hashToken(token), Date.now());
    if (!user) return res.status(401).json({ error: 'Please log in.' });
    req.user = user;
    next();
};
