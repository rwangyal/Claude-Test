import fs from 'fs';
import path from 'path';
import { Client } from 'pg';
import { TEST_DATABASE_URL } from './env';

/** Rebuilds the test database from database/schema.sql before each run. */
export default async (): Promise<void> => {
  const name = new URL(TEST_DATABASE_URL).pathname.slice(1);
  if (!name.includes('test')) {
    throw new Error(`Refusing to wipe "${name}": the test database's name must contain "test"`);
  }

  const client = new Client({ connectionString: TEST_DATABASE_URL });
  await client.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    await client.query(fs.readFileSync(path.join(__dirname, '../../database/schema.sql'), 'utf8'));
  } finally {
    await client.end();
  }
};
