export type OrderStatus =
  | 'pending'
  | 'routing'
  | 'building'
  | 'submitted'
  | 'confirmed'
  | 'failed';

export type SupportedOrderType = 'MARKET';

export interface OrderPayload {
  tokenIn: string;
  tokenOut: string;
  amount: number;
  orderType: SupportedOrderType;
}

export interface OrderJobData extends OrderPayload {
  orderId: string;
}

export interface OrderLifecycleMessage {
  orderId: string;
  status: OrderStatus;
  details?: Record<string, unknown>;
}

export interface DexQuote {
  dex: 'Raydium' | 'Meteora';
  price: number;
}

export interface SwapResult {
  txHash: string;
  executedPrice: number;
}


