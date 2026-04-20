import type { Knex } from 'knex';
import * as path from 'node:path';

const dbFile = process.env.DB_FILE ?? './data/app.sqlite';

const config: { [key: string]: Knex.Config } = {
  development: {
    client: 'better-sqlite3',
    connection: { filename: dbFile },
    useNullAsDefault: true,
    migrations: {
      directory: path.join(__dirname, 'src/database/migrations'),
      extension: 'ts',
    },
    pool: {
      afterCreate: (conn: any, done: (err: Error | null) => void) => {
        conn.pragma('journal_mode = WAL');
        conn.pragma('foreign_keys = ON');
        done(null);
      },
    },
  },
  production: {
    client: 'better-sqlite3',
    connection: { filename: dbFile },
    useNullAsDefault: true,
    migrations: {
      directory: path.join(__dirname, 'dist/database/migrations'),
      extension: 'js',
    },
    pool: {
      afterCreate: (conn: any, done: (err: Error | null) => void) => {
        conn.pragma('journal_mode = WAL');
        conn.pragma('foreign_keys = ON');
        done(null);
      },
    },
  },
};

export default config;
