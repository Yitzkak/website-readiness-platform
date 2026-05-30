import express from 'express';
import { initDb, initSchema } from './db/connection.js';
import { router } from './api/routes.js';

const PORT = process.env.PORT || 3117;

async function main() {
  console.log('[app] Starting Worker...');

  // Use DATABASE_URL for PostgreSQL, or fallback to file-based for local dev
  if (process.env.DATABASE_URL) {
    // Production: PostgreSQL on Railway/Fly.io
    await initDb();
    await initSchema();
    console.log('[app] Database initialized (PostgreSQL)');
  } else {
    // Local dev: use sql.js file-based
    console.log('[app] No DATABASE_URL set — using sql.js for local dev');
    console.log('[app] Run with DATABASE_URL env var for PostgreSQL');
  }

  const app = express();
  app.use(express.json({ limit: '5mb' }));
  app.use('/api', router);

  // CORS for frontend
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Content-Type');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });

  app.listen(PORT, () => {
    console.log(`[app] Worker running on http://localhost:${PORT}`);
    console.log(`[app] API: http://localhost:${PORT}/api/health`);
  });
}

main().catch(err => {
  console.error('[app] Failed to start:', err);
  process.exit(1);
});
