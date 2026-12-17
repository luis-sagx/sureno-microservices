import { describe, expect, it } from 'vitest';
import {
  OrderRuleError,
  assertCanCheckout,
  assertStatusTransition,
  toCents,
  type CustomerProfile,
  type PricedCartItem,
} from './order-rules.js';

const customer: CustomerProfile = {
  userId: 'customer-1',
  roles: ['CUSTOMER'],
  verificationState: 'APPROVED',
  businessRequestState: null,
};

const item = (type: 'UNIDAD' | 'CAJA', lineTotal: string): PricedCartItem => ({
  presentationType: type,
  lineTotal,
});

describe('order business rules', () => {
  it('allows a verified B2C order at the documented $20 minimum', () => {
    expect(() => assertCanCheckout(customer, [item('UNIDAD', '20.00')], '20.00')).not.toThrow();
  });

  it('rejects a B2C order below $20', () => {
    expect(() => assertCanCheckout(customer, [item('UNIDAD', '19.99')], '19.99'))
      .toThrow(OrderRuleError);
  });

  it('requires approved identity and approved B2B request', () => {
    expect(() => assertCanCheckout({ ...customer, verificationState: 'PENDING' }, [item('CAJA', '24.00')], '24.00'))
      .toThrow(OrderRuleError);
    expect(() => assertCanCheckout({ ...customer, roles: ['CUSTOMER_B2B'], businessRequestState: 'PENDING' }, [item('CAJA', '24.00')], '24.00'))
      .toThrow(OrderRuleError);
  });

  it('requires a customer role, a positive total, and a non-pending B2C business request', () => {
    expect(() => assertCanCheckout({ ...customer, roles: ['ADMIN'] }, [item('UNIDAD', '20.00')], '20.00'))
      .toThrow(/perfil de cliente/i);
    expect(() => assertCanCheckout(customer, [], '0.00')).toThrow(/mayor a cero/i);
    expect(() => assertCanCheckout({ ...customer, businessRequestState: 'PENDING' }, [item('UNIDAD', '20.00')], '20.00'))
      .toThrow(/pendiente/i);
  });

  it('rejects malformed prices from the pricing service', () => {
    expect(() => toCents('20.999')).toThrow(/formato monetario/i);
  });

  it('allows only full case presentations for an approved B2B customer', () => {
    const b2b: CustomerProfile = {
      ...customer,
      roles: ['CUSTOMER', 'CUSTOMER_B2B'],
      businessRequestState: 'APPROVED',
    };
    expect(() => assertCanCheckout(b2b, [item('CAJA', '24.00')], '24.00')).not.toThrow();
    expect(() => assertCanCheckout(b2b, [item('UNIDAD', '24.00')], '24.00'))
      .toThrow(OrderRuleError);
  });

  it('allows only documented order status transitions', () => {
    expect(() => assertStatusTransition('PENDING_REVIEW', 'CONFIRMED')).not.toThrow();
    expect(() => assertStatusTransition('PENDING_REVIEW', 'DELIVERED')).toThrow(OrderRuleError);
  });
});
