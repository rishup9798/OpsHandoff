import app from './app.js';
import { connectDb } from './config/db.js';
import { assertEnv, env } from './config/env.js';

try {
  assertEnv();
  await connectDb(env.mongoUri);
  app.listen(env.port, (error) => {
    if (error) throw error;
    console.log(`API running on http://localhost:${env.port}`);
  });
} catch (error) {
  console.error('Could not start the server:', error.message);
  process.exit(1);
}
