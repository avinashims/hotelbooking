const config = require('./config');
//const { connectDb } = require('./config/db');
const { connectRedis } = require('./config/redis');
const app = require('./app');

async function start() {
  await connectDb();
  connectRedis();

  if (config.runWorkers) {
    const { startWorkers } = require('./jobs/workers');
    startWorkers();
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`API listening on http://0.0.0.0:${config.port}`);
  });
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
