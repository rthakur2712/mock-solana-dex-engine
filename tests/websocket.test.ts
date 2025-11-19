import { describe, expect, it, vi } from 'vitest';
import { OrderWebSocketManager } from '../src/websocket/order.ws';

let messageSink: string[] = [];

vi.mock('ws', () => {
  class MockWebSocket {
    static OPEN = 1;
    readyState = MockWebSocket.OPEN;

    send(payload: string) {
      messageSink.push(payload);
    }

    on() {
      return undefined;
    }
  }

  class MockServer {
    handleUpgrade(
      _request: unknown,
      _socket: unknown,
      _head: unknown,
      callback: (socket: MockWebSocket) => void,
    ) {
      callback(new MockWebSocket());
    }
  }

  return { WebSocket: MockWebSocket, Server: MockServer };
});

class FakeRedis {
  private store = new Map<string, string>();

  async set(key: string, value: string) {
    this.store.set(key, value);
  }

  async del(key: string) {
    this.store.delete(key);
  }
}

describe('OrderWebSocketManager', () => {
  it('serializes lifecycle messages', async () => {
    messageSink = [];
    const manager = new OrderWebSocketManager(new FakeRedis() as never);
    const socketsMap = (manager as unknown as {
      sockets: Map<string, unknown>;
    }).sockets;

    const { WebSocket } = await import('ws');
    const mockSocket = new WebSocket();

    socketsMap.set('order-1', mockSocket as never);

    manager.send('order-1', 'routing', { foo: 'bar' });
    expect(messageSink).toHaveLength(1);

    const parsed = JSON.parse(messageSink[0]);
    expect(parsed.orderId).toBe('order-1');
    expect(parsed.status).toBe('routing');
    expect(parsed.details).toEqual({ foo: 'bar' });
  });
});



