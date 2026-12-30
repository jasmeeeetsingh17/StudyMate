import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createApp } from './app.js';
import { openDatabase } from './db.js';

const root = resolve(import.meta.dirname, '..');
const envFile = join(root, '.env');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const port = Number(process.env.PORT) || 4000;
const url = process.env.TURSO_DATABASE_URL;
const db = await openDatabase(url
    ? { url, authToken: process.env.TURSO_AUTH_TOKEN }
    : { path: resolve(root, process.env.DATABASE_PATH || 'data/studymate.db') });
const app = createApp({ db, distPath: join(root, 'dist'), trustProxy: process.env.TRUST_PROXY === '1' });

app.listen(port, (error) => {
    if (error) {
        console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Set PORT in .env.` : error);
        process.exit(1);
    }
    console.log(`StudyMate is running on http://localhost:${port}`);
});
