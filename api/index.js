// Entry point on Vercel, which serves the web app itself and sends /api requests here.
import { createApp } from '../server/app.js';
import { openDatabase } from '../server/db.js';

const url = process.env.TURSO_DATABASE_URL;
if (!url) throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in the Vercel project settings.');

export default createApp({
    db: await openDatabase({ url, authToken: process.env.TURSO_AUTH_TOKEN }),
    trustProxy: true,
});
