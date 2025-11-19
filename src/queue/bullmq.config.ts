import { Queue, QueueEvents } from 'bullmq';
import { OrderJobData } from '../types';

export const redisConnection = {
  host: process.env.REDIS_HOST ?? '127.0.0.1',
  port: Number(process.env.REDIS_PORT ?? 6379),
  password: process.env.REDIS_PASSWORD,
};

export const orderQueue = new Queue<OrderJobData>('orderQueue', {
  connection: redisConnection,
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 500,
    },
    removeOnComplete: true,
    removeOnFail: false,
  },
});

export const orderQueueEvents = new QueueEvents('orderQueue', {
  connection: redisConnection,
});


