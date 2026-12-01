// Lists the movies in the database: `npm run db:check`
import { Db } from '../src/db/client';

const db = new Db(process.env.DATABASE_URL || '', { tcp: true });
try {
  const rows = await db.query<{ id: string; title: string; poster_url: string }>('SELECT id, title, poster_url FROM movies ORDER BY created_at');
  console.log('MOVIES IN DB:', rows.map((m) => ({ id: m.id, title: m.title, posterUrl: m.poster_url })));
} finally {
  await db.close();
}
