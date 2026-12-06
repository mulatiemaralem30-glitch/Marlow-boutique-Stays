import 'dotenv/config';
import { createApp } from './app.js';
import { closeDb, databaseKind, initDb } from './db.js';
import { seedIfEmpty } from './seed.js';

const port = Number(process.env.PORT || 4000);

async function start() {
  await initDb();
  const seedResult = await seedIfEmpty();
  if (seedResult.seeded) {
    console.log(`Seeded Marlow database with ${seedResult.hotels} boutique hotels.`);
  }

  const app = createApp();
  const server = app.listen(port, () => {
    console.log(`Marlow API listening on http://localhost:${port} (${databaseKind()})`);
  });

  const shutdown = async () => {
    server.close(async () => {
      await closeDb();
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
