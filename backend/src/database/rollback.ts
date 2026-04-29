import 'dotenv/config';
import { rollbackLastMigration } from './migrationRunner';
import { pool } from '../config/database';

async function main(): Promise<void> {
  try {
    await rollbackLastMigration();
  } catch (error) {
    console.error('Rollback failed:', error);
    process.exit(1);
  } finally {
    await pool.end();
  }
}

main();
