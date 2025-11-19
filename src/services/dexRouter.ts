import { DexQuote, OrderPayload } from '../types';
import { sleep } from '../utils/sleep';

const BASE_PRICE = 1.0;

const variance = (min: number, max: number) =>
  min + Math.random() * (max - min);

const formatQuoteLog = (label: string, quote: DexQuote) =>
  `[DexRouter] ${label} quote → ${quote.dex} @ ${quote.price.toFixed(6)}`;

export class DexRouter {
  async getRaydiumQuote(order: OrderPayload): Promise<DexQuote> {
    await sleep(200);
    const variancePct = variance(0.02, 0.04);
    const price = BASE_PRICE * (1 + variancePct) * order.amount;
    return { dex: 'Raydium', price };
  }

  async getMeteoraQuote(order: OrderPayload): Promise<DexQuote> {
    await sleep(200);
    const variancePct = variance(0.03, 0.05);
    const price = BASE_PRICE * (1 + variancePct) * order.amount;
    return { dex: 'Meteora', price };
  }

  async findBestQuote(order: OrderPayload): Promise<DexQuote> {
    const [raydium, meteora] = await Promise.all([
      this.getRaydiumQuote(order),
      this.getMeteoraQuote(order),
    ]);

    const best = raydium.price <= meteora.price ? raydium : meteora;

    console.info(formatQuoteLog('Raydium', raydium));
    console.info(formatQuoteLog('Meteora', meteora));
    console.info(
      `[DexRouter] Decision → ${best.dex} selected for ${order.tokenIn}/${order.tokenOut}`,
    );

    return best;
  }
}

export const dexRouter = new DexRouter();


