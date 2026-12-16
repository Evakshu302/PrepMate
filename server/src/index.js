import { config, validateConfig } from './config/env.js';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';

async function start() {
  validateConfig();
  await connectDB();
  const app = createApp();
  app.listen(config.port, () => {
    console.log(`PrepMate server listening on http://localhost:${config.port} (${config.env})`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
