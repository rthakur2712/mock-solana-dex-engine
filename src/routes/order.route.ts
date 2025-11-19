import { randomUUID } from 'crypto';
import { FastifyPluginAsync } from 'fastify';
import { Queue } from 'bullmq';
import { z } from 'zod';
import { OrderJobData, OrderPayload } from '../types';
import { OrderService } from '../services/order.service';
import { OrderWebSocketManager } from '../websocket/order.ws';

const orderSchema = z.object({
  tokenIn: z.string().min(1),
  tokenOut: z.string().min(1),
  amount: z.number().positive(),
  orderType: z.literal('MARKET'),
});

interface OrderRouteOptions {
  orderService: OrderService;
  wsManager: OrderWebSocketManager;
  orderQueue: Queue<OrderJobData>;
}

const orderRoutes: FastifyPluginAsync<OrderRouteOptions> = async (
  fastify,
  options,
) => {
  fastify.post('/api/orders/execute', async (request, reply) => {
    const upgradeHeader = request.headers['upgrade'];
    if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
      reply.code(426).send({
        message: 'Upgrade header required. Include Connection: Upgrade.',
      });
      return;
    }

    const payload = orderSchema.parse(request.body ?? {}) satisfies OrderPayload;
    const orderId = randomUUID();

    await options.orderService.createOrder(orderId, payload);

    const jobData: OrderJobData = { ...payload, orderId };
    await options.orderQueue.add('order-execution', jobData);

    await options.wsManager.upgradeConnection(orderId, request, reply, {
      tokenIn: payload.tokenIn,
      tokenOut: payload.tokenOut,
      amount: payload.amount,
    });
  });
};

export default orderRoutes;


