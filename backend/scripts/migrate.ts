// Creates/updates the database tables: `npm run db:migrate`
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Db } from '../src/db/client';

const db = new Db(process.env.DATABASE_URL || '', { tcp: true }); // TCP: allows multi-statement SQL
const schema = readFileSync(join(import.meta.dirname, '../src/db/schema.sql'), 'utf8');

try {
  await db.query(schema);
  console.log('✅ Schema is up to date');
} catch (err) {
  console.error('❌ Migration failed:', (err as Error).message);
  process.exitCode = 1;
} finally {
  await db.close();
}
