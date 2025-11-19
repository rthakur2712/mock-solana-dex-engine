import { randomBytes } from 'crypto';
import { Pool } from 'pg';
import { OrderJobData, OrderPayload, OrderStatus, SwapResult } from '../types';
import { sleep } from '../utils/sleep';

const randomHex = (length = 32) => randomBytes(length / 2).toString('hex');

export class OrderService {
  constructor(private readonly pool: Pool) {}

  async createOrder(orderId: string, payload: OrderPayload): Promise<void> {
    await this.pool.query(
      `
        INSERT INTO orders (
          id, token_in, token_out, amount, order_type, status
        ) VALUES ($1, $2, $3, $4, $5, $6)
      `,
      [
        orderId,
        payload.tokenIn,
        payload.tokenOut,
        payload.amount,
        payload.orderType,
        'pending',
      ],
    );
  }

  async updateStatus(
    orderId: string,
    status: OrderStatus,
    extra?: Partial<{
      chosenDex: string | null;
      executedPrice: number | null;
      txHash: string | null;
      error: string | null;
    }>,
  ): Promise<void> {
    const fields: string[] = ['status = $2'];
    const values: Array<string | number | null> = [orderId, status];
    let index = 3;

    if (extra?.chosenDex !== undefined) {
      fields.push(`chosen_dex = $${index++}`);
      values.push(extra.chosenDex);
    }

    if (extra?.executedPrice !== undefined) {
      fields.push(`executed_price = $${index++}`);
      values.push(extra.executedPrice);
    }

    if (extra?.txHash !== undefined) {
      fields.push(`tx_hash = $${index++}`);
      values.push(extra.txHash);
    }

    if (extra?.error !== undefined) {
      fields.push(`error = $${index++}`);
      values.push(extra.error);
    }

    fields.push('updated_at = NOW()');

    await this.pool.query(
      `UPDATE orders SET ${fields.join(', ')} WHERE id = $1`,
      values,
    );
  }

  async recordFailure(orderId: string, error: Error | string): Promise<void> {
    await this.updateStatus(orderId, 'failed', {
      error: typeof error === 'string' ? error : error.message,
    });
  }

  async executeSwap(dex: string, job: OrderJobData): Promise<SwapResult> {
    const latencyMs = 2000 + Math.random() * 1000;
    await sleep(latencyMs);

    const executedPrice = job.amount * (1 + Math.random() * 0.01);
    const txHash = `MOCK_${randomHex(32).toUpperCase()}`;

    return { txHash, executedPrice };
  }
}


