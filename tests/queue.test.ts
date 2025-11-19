import { describe, expect, it } from 'vitest';
import { ORDER_WORKER_CONCURRENCY } from '../src/queue/constants';

describe('Order worker configuration', () => {
  it('processes up to 10 jobs concurrently as required', () => {
    expect(ORDER_WORKER_CONCURRENCY).toBe(10);
  });
});


