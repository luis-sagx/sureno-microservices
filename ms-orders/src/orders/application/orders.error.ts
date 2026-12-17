export type OrdersErrorCode = 'bad_request' | 'unauthorized' | 'forbidden' | 'not_found' | 'unavailable';

export class OrdersError extends Error {
  constructor(public readonly code: OrdersErrorCode, message: string) {
    super(message);
    this.name = 'OrdersError';
  }
}
