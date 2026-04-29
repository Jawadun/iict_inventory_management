import { Pool } from 'pg';
import * as fs from 'fs';
import * as path from 'path';
import { config } from '../config/app';

const pool = new Pool({
  host: config.db.host,
  port: config.db.port,
  database: config.db.database,
  user: config.db.user,
  password: config.db.password,
});

const migrationsDir = path.join(__dirname, 'migrations');

interface MigrationLog {
  name: string;
  executed_at: Date;
}

async function createMigrationsTable(): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS _migrations (
      id SERIAL PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      executed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
    )
  `);
  console.log('Migrations table ensured.');
}

async function getExecutedMigrations(): Promise<string[]> {
  const { rows } = await pool.query<MigrationLog>(
    'SELECT name FROM _migrations ORDER BY name ASC'
  );
  return rows.map((r) => r.name);
}

async function runMigration(filename: string): Promise<void> {
  const filePath = path.join(migrationsDir, filename);
  const sql = fs.readFileSync(filePath, 'utf-8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(sql);
    await client.query(
      'INSERT INTO _migrations (name) VALUES ($1)',
      [filename]
    );
    await client.query('COMMIT');
    console.log(`  ✓ Applied: ${filename}`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`  ✗ Failed: ${filename}`);
    console.error(`    Error: ${(error as Error).message}`);
    throw error;
  } finally {
    client.release();
  }
}

export async function runMigrations(): Promise<void> {
  console.log('Running database migrations...\n');

  await createMigrationsTable();

  const executed = await getExecutedMigrations();

  const files = fs
    .readdirSync(migrationsDir)
    .filter((f) => f.endsWith('.sql') && !f.startsWith('rollback'))
    .sort();

  const pending = files.filter((f) => !executed.includes(f));

  if (pending.length === 0) {
    console.log('No pending migrations. Database is up to date.');
    return;
  }

  console.log(`Found ${pending.length} pending migration(s):\n`);

  for (const file of pending) {
    await runMigration(file);
  }

  console.log(`\n✓ All migrations applied successfully.`);
}

export async function rollbackLastMigration(): Promise<void> {
  const executed = await getExecutedMigrations();
  if (executed.length === 0) {
    console.log('No migrations to roll back.');
    return;
  }

  const lastMigration = executed[executed.length - 1];
  console.log(`Rolling back: ${lastMigration}\n`);

  const filePath = path.join(migrationsDir, lastMigration);
  const sql = fs.readFileSync(filePath, 'utf-8');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const rollbackLines = sql
      .split('\n')
      .filter((line) => line.trim().startsWith('-- '))
      .filter((line) => line.includes('DROP ') || line.includes('DELETE '))
      .map((line) => line.replace(/^-- /, ''));

    if (rollbackLines.length === 0) {
      throw new Error('No rollback SQL found in migration file');
    }

    for (const line of rollbackLines) {
      await client.query(line);
    }

    await client.query('DELETE FROM _migrations WHERE name = $1', [lastMigration]);
    await client.query('COMMIT');
    console.log(`✓ Rolled back: ${lastMigration}`);
  } catch (error) {
    await client.query('ROLLBACK');
    console.error(`✗ Rollback failed: ${(error as Error).message}`);
    throw error;
  } finally {
    client.release();
  }
}
