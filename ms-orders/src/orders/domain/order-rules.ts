export type PresentationType = 'UNIDAD' | 'CAJA';
export type CustomerSegment = 'B2B' | 'B2C';
export type OrderStatus =
  | 'PENDING_REVIEW'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'PREPARING'
  | 'READY_FOR_DELIVERY'
  | 'DELIVERED';

export interface CustomerProfile {
  userId: string;
  roles: string[];
  verificationState: string;
  businessRequestState: string | null;
}

export interface PricedCartItem {
  presentationType: PresentationType;
  lineTotal: string;
}

export class OrderRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'OrderRuleError';
  }
}

const STATUS_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PENDING_REVIEW: ['CONFIRMED', 'REJECTED'],
  CONFIRMED: ['PREPARING'],
  REJECTED: [],
  PREPARING: ['READY_FOR_DELIVERY'],
  READY_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
};

export function customerSegment(profile: CustomerProfile): CustomerSegment {
  return profile.roles.includes('CUSTOMER_B2B') ? 'B2B' : 'B2C';
}

export function assertCanCheckout(
  profile: CustomerProfile,
  items: readonly PricedCartItem[],
  total: string,
): void {
  if (profile.verificationState !== 'APPROVED') {
    throw new OrderRuleError('Debes tener la identidad verificada para realizar pedidos.');
  }
  if (!profile.roles.some((role) => role === 'CUSTOMER' || role === 'CUSTOMER_B2B')) {
    throw new OrderRuleError('La cuenta no tiene un perfil de cliente habilitado.');
  }

  const segment = customerSegment(profile);
  if (toCents(total) <= 0) throw new OrderRuleError('El subtotal del pedido debe ser mayor a cero.');
  if (segment === 'B2B') {
    if (profile.businessRequestState !== 'APPROVED') {
      throw new OrderRuleError('La solicitud comercial debe estar aprobada para realizar pedidos B2B.');
    }
    if (items.some((item) => item.presentationType !== 'CAJA')) {
      throw new OrderRuleError('Los pedidos B2B se realizan únicamente por cajas completas.');
    }
    return;
  }

  if (profile.businessRequestState === 'PENDING') {
    throw new OrderRuleError('La solicitud comercial todavía está pendiente de revisión.');
  }
  if (toCents(total) < 2000) {
    throw new OrderRuleError('El pedido B2C debe tener un subtotal mínimo de $20.00.');
  }
}

export function assertStatusTransition(current: OrderStatus, next: OrderStatus): void {
  if (!STATUS_TRANSITIONS[current]?.includes(next)) {
    throw new OrderRuleError(`No se permite cambiar el pedido de ${current} a ${next}.`);
  }
}

export function toCents(amount: string): number {
  if (!/^\d+(?:\.\d{1,2})?$/.test(amount)) {
    throw new OrderRuleError('El precio devuelto por MS04 no tiene un formato monetario válido.');
  }
  const [units, fraction = ''] = amount.split('.');
  return Number(units) * 100 + Number(fraction.padEnd(2, '0'));
}

export function fromCents(amount: number): string {
  return `${Math.floor(amount / 100)}.${String(amount % 100).padStart(2, '0')}`;
}
