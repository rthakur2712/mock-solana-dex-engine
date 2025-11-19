import Fastify from 'fastify';
import dotenv from 'dotenv';
import { Pool } from 'pg';
import Redis from 'ioredis';
import orderRoutes from './routes/order.route';
import { orderQueue } from './queue/bullmq.config';
import { OrderService } from './services/order.service';
import { dexRouter } from './services/dexRouter';
import { OrderWebSocketManager } from './websocket/order.ws';
import { startOrderWorker } from './queue/order.processor';

dotenv.config();

const buildPool = () =>
  new Pool({
    connectionString:
      process.env.DATABASE_URL ??
      'postgresql://neondb_owner:vaoVjh0w2JMe@ep-damp-sky-a5v0jy60.us-east-2.aws.neon.tech/neondb?sslmode=require',
  });

const buildRedis = () => {
  if (process.env.REDIS_URL) {
    return new Redis(process.env.REDIS_URL);
  }

  return new Redis({
    host: process.env.REDIS_HOST ?? '127.0.0.1',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD,
  });
};

const start = async () => {
  const fastify = Fastify({
    logger: true,
  });

  const pool = buildPool();
  const redis = buildRedis();
  const orderService = new OrderService(pool);
  const wsManager = new OrderWebSocketManager(redis);

  const worker = startOrderWorker({
    orderService,
    router: dexRouter,
    wsManager,
  });

  fastify.register(orderRoutes, {
    orderService,
    wsManager,
    orderQueue,
  });

  const port = Number(process.env.PORT ?? 3000);
  const host = process.env.HOST ?? '0.0.0.0';

  const shutdown = async () => {
    fastify.log.info('Graceful shutdown initiated.');
    await worker.close();
    await orderQueue.close();
    await pool.end();
    await redis.quit();
    await fastify.close();
    process.exit(0);
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  try {
    await fastify.listen({ port, host });
    fastify.log.info(`Server listening on http://${host}:${port}`);
  } catch (error) {
    fastify.log.error(error);
    await shutdown();
  }
};

void start();


