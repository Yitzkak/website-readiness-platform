/**
 * PostgreSQL database connection for the worker.
 * Uses Supabase or any PG-compatible service.
 */

let pool;

export function initDb() {
  const pg = await import('pg');
  const { Pool } = pg.default || pg;

  pool = new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
  });
}

export function getDb() {
  if (!pool) throw new Error('DB not initialized');
  return pool;
}

export async function query(sql, params = []) {
  const res = await pool.query(sql, params);
  return res.rows;
}

export async function closeDb() {
  if (pool) {
    await pool.end();
    pool = null;
  }
}

export async function initSchema() {
  const { readFileSync } = await import('fs');
  const { dirname, join } = await import('path');
  const { fileURLToPath } = await import('url');

  const __dirname = dirname(fileURLToPath(import.meta.url));
  const schema = readFileSync(join(__dirname, 'schema.sql'), 'utf-8');
  await pool.query(schema);
  console.log('[db] Schema applied');
}
