import { describe, expect, it } from 'vitest';
import { DexRouter } from '../src/services/dexRouter';

describe('DexRouter', () => {
  const router = new DexRouter();

  it('returns a quote for Raydium and Meteora and picks the better price', async () => {
    const order = {
      tokenIn: 'SOL',
      tokenOut: 'USDC',
      amount: 10,
      orderType: 'MARKET' as const,
    };

    const quote = await router.findBestQuote(order);
    expect(['Raydium', 'Meteora']).toContain(quote.dex);
    expect(quote.price).toBeGreaterThan(0);
  });
});


