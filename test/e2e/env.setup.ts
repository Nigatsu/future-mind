import * as os from 'node:os';
import * as path from 'node:path';
import * as fs from 'node:fs';

// Allow knex migrator to load .ts migration files at test time.
// eslint-disable-next-line @typescript-eslint/no-require-imports
require('ts-node/register/transpile-only');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'fm-e2e-'));
const storageDir = path.join(tmp, 'images');
const dbFile = path.join(tmp, 'app.sqlite');
fs.mkdirSync(storageDir, { recursive: true });

process.env.NODE_ENV = 'test';
process.env.APP_PORT = '3000';
process.env.APP_BASE_URL = 'http://localhost:3000';
process.env.API_TOKEN = 'test-token-0123456789';
process.env.DB_FILE = dbFile;
process.env.STORAGE_DIR = storageDir;
process.env.MAX_UPLOAD_MB = '5';
process.env.FM_E2E_TMP_DIR = tmp;
