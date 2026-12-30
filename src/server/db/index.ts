import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createClient, type Client } from '@libsql/client';
import { drizzle } from 'drizzle-orm/libsql';
import { MIGRATIONS } from './migrations';
import * as schema from './schema';

export const migrate = async (client: Client) => {
    await client.execute('CREATE TABLE IF NOT EXISTS migrations (version INTEGER PRIMARY KEY)');
    const { rows } = await client.execute('SELECT max(version) AS version FROM migrations');
    if (Number(rows[0]?.version ?? 0) >= MIGRATIONS.length) return;

    // Checked again inside a write transaction, in case two servers start at the same moment.
    const tx = await client.transaction('write');
    try {
        const current = await tx.execute('SELECT max(version) AS version FROM migrations');
        for (let version = Number(current.rows[0]?.version ?? 0) + 1; version <= MIGRATIONS.length; version += 1) {
            for (const statement of MIGRATIONS[version - 1] ?? []) await tx.execute(statement);
            await tx.execute({ sql: 'INSERT INTO migrations (version) VALUES (?)', args: [version] });
        }
        await tx.commit();
    } finally {
        tx.close();
    }
};

export const openDatabase = async (options: { url: string; authToken?: string } | { path: string }) => {
    let client: Client;
    if ('path' in options) {
        const path = resolve(/* turbopackIgnore: true */ options.path);
        mkdirSync(dirname(path), { recursive: true });
        client = createClient({ url: pathToFileURL(path).href });
    } else {
        client = createClient(options);
    }
    await migrate(client);
    return drizzle(client, { schema });
};

export type Database = Awaited<ReturnType<typeof openDatabase>>;

// Kept on globalThis so the development server doesn't open a new connection on every reload.
const store = globalThis as typeof globalThis & { studymateDb?: Promise<Database> };

export const getDb = () => {
    if (!store.studymateDb) {
        const url = process.env.TURSO_DATABASE_URL;
        if (!url && process.env.VERCEL) throw new Error('Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN in the project settings.');
        store.studymateDb = openDatabase(url
            ? { url, authToken: process.env.TURSO_AUTH_TOKEN }
            : { path: process.env.DATABASE_PATH || 'data/studymate.db' });
        // Try again on the next request instead of failing for good.
        store.studymateDb.catch(() => { store.studymateDb = undefined; });
    }
    return store.studymateDb;
};
