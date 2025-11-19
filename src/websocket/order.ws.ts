import { randomUUID } from 'crypto';
import { FastifyReply, FastifyRequest } from 'fastify';
import Redis from 'ioredis';
import { Server as WebSocketServer, WebSocket } from 'ws';
import { OrderLifecycleMessage, OrderStatus } from '../types';

export class OrderWebSocketManager {
  private readonly wss: WebSocketServer;
  private readonly sockets = new Map<string, WebSocket>();

  constructor(private readonly redis: Redis) {
    this.wss = new WebSocketServer({ noServer: true });
  }

  async upgradeConnection(
    orderId: string,
    request: FastifyRequest,
    reply: FastifyReply,
    initialDetails?: Record<string, unknown>,
  ): Promise<void> {
    reply.hijack();

    await new Promise<void>((resolve) => {
      this.wss.handleUpgrade(
        request.raw,
        request.raw.socket,
        Buffer.alloc(0),
        async (ws) => {
          this.sockets.set(orderId, ws);
          const connectionId = randomUUID();
          await this.redis.set(`ws:${orderId}`, connectionId, 'EX', 3600);

          ws.on('close', async () => {
            this.sockets.delete(orderId);
            await this.redis.del(`ws:${orderId}`);
          });

          const bootstrap: OrderLifecycleMessage = {
            orderId,
            status: 'pending',
            details: initialDetails ?? { message: 'Order received.' },
          };

          ws.send(JSON.stringify(bootstrap));
          resolve();
        },
      );
    });
  }

  send(orderId: string, status: OrderStatus, details?: Record<string, unknown>) {
    const socket = this.sockets.get(orderId);
    if (!socket || socket.readyState !== WebSocket.OPEN) return;

    const payload: OrderLifecycleMessage = {
      orderId,
      status,
      details,
    };

    socket.send(JSON.stringify(payload));
  }
}


