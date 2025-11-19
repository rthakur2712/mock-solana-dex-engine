import { Job, Worker } from 'bullmq';
import { DexRouter } from '../services/dexRouter';
import { OrderService } from '../services/order.service';
import { OrderWebSocketManager } from '../websocket/order.ws';
import { redisConnection } from './bullmq.config';
import { OrderJobData } from '../types';
import { sleep } from '../utils/sleep';
import { ORDER_WORKER_CONCURRENCY } from './constants';

interface ProcessorDeps {
  orderService: OrderService;
  router: DexRouter;
  wsManager: OrderWebSocketManager;
}

const emit = (
  wsManager: OrderWebSocketManager,
  job: Job<OrderJobData>,
  status: 'pending' | 'routing' | 'building' | 'submitted' | 'confirmed' | 'failed',
  details?: Record<string, unknown>,
) => {
  wsManager.send(job.data.orderId, status, details);
};

export const startOrderWorker = (deps: ProcessorDeps): Worker<OrderJobData> => {
  const worker = new Worker<OrderJobData>(
    'orderQueue',
    async (job) => {
      const { orderService, router, wsManager } = deps;
      const { orderId } = job.data;

      try {
        await orderService.updateStatus(orderId, 'routing');
        emit(wsManager, job, 'routing', { message: 'Selecting best route.' });
        job.updateProgress(10);

        const bestQuote = await router.findBestQuote(job.data);
        await orderService.updateStatus(orderId, 'building', {
          chosenDex: bestQuote.dex,
        });
        emit(wsManager, job, 'building', {
          dex: bestQuote.dex,
          price: bestQuote.price,
        });
        job.updateProgress(40);

        await sleep(500);
        await orderService.updateStatus(orderId, 'submitted');
        emit(wsManager, job, 'submitted', { dex: bestQuote.dex });
        job.updateProgress(70);

        const swap = await orderService.executeSwap(bestQuote.dex, job.data);
        await orderService.updateStatus(orderId, 'confirmed', {
          chosenDex: bestQuote.dex,
          executedPrice: swap.executedPrice,
          txHash: swap.txHash,
        });

        emit(wsManager, job, 'confirmed', {
          dex: bestQuote.dex,
          executedPrice: swap.executedPrice,
          txHash: swap.txHash,
        });
        job.updateProgress(100);
      } catch (error) {
        console.error('[OrderWorker] Failure', error);
        await deps.orderService.recordFailure(orderId, error as Error);
        emit(wsManager, job, 'failed', {
          reason: error instanceof Error ? error.message : String(error),
        });
        throw error;
      }
    },
    {
      connection: redisConnection,
      concurrency: ORDER_WORKER_CONCURRENCY,
    },
  );

  worker.on('failed', (job, err) => {
    console.error(
      `[OrderWorker] Job ${job?.data.orderId ?? job?.id} failed: ${err.message}`,
    );
  });

  worker.on('completed', (job) => {
    console.info(
      `[OrderWorker] Job ${job.data.orderId} confirmed in ${job.attemptsMade + 1
      } attempt(s).`,
    );
  });

  worker.on('progress', (job, progress) => {
    console.info(`[OrderWorker] ${job.data.orderId} progress → ${progress}%`);
  });

  worker.on('error', (err) => {
    console.error('[OrderWorker] fatal error', err);
  });

  return worker;
};


