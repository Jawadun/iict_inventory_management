import { Pool, type PoolConfig } from 'pg';
import { config } from '../config/app';

const poolConfig: PoolConfig = {
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
  min: config.db.poolMin,
  max: config.db.poolMax,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
};

export const pool = new Pool(poolConfig);

pool.on('error', (err) => {
  console.error('Unexpected error on idle database client', err);
  process.exit(1);
});

export async function testConnection(): Promise<void> {
  const client = await pool.connect();
  try {
    const result = await client.query('SELECT NOW()');
    console.log('Database connected successfully:', result.rows[0].now);
  } finally {
    client.release();
  }
}

export async function closePool(): Promise<void> {
  await pool.end();
  console.log('Database pool closed');
}

export interface TransactionClient {
  query: typeof pool.query;
  commit: () => Promise<void>;
  rollback: () => Promise<void>;
  release: () => void;
}

export async function beginTransaction(): Promise<TransactionClient> {
  const client = await pool.connect();
  await client.query('BEGIN');

  let committed = false;
  let released = false;

  return {
    query: client.query.bind(client),
    commit: async () => {
      if (!committed && !released) {
        await client.query('COMMIT');
        committed = true;
      }
    },
    rollback: async () => {
      if (!committed && !released) {
        await client.query('ROLLBACK');
        committed = true;
      }
    },
    release: () => {
      if (!released) {
        client.release();
        released = true;
      }
    },
  };
}
