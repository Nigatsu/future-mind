import knex, { Knex } from 'knex';

export const KNEX_TOKEN = Symbol('KNEX_CONNECTION');

interface BetterSqlite3Conn {
  pragma(source: string): unknown;
}

export function buildKnex(dbFile: string): Knex {
  return knex({
    client: 'better-sqlite3',
    connection: { filename: dbFile },
    useNullAsDefault: true,
    migrations: {
      directory: `${__dirname}/migrations`,
      extension: __filename.endsWith('.ts') ? 'ts' : 'js',
    },
    pool: {
      afterCreate: (conn: BetterSqlite3Conn, done: (err: Error | null) => void) => {
        conn.pragma('journal_mode = WAL');
        conn.pragma('foreign_keys = ON');
        done(null);
      },
    },
  });
}
