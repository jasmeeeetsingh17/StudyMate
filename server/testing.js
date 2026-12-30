import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { openDatabase } from './db.js';

// A new, empty database for one test.
export const openTestDatabase = () =>
    openDatabase({ path: join(mkdtempSync(join(tmpdir(), 'studymate-')), 'test.db') });
