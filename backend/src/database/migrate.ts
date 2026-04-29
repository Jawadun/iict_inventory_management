import 'dotenv/config';
import { runMigrations } from './migrationRunner';
import { pool } from '../config/database';

async function main(): Promise<void> {
  try {
    await runMigrations();
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
