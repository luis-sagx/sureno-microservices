import { describe, expect, it, vi } from 'vitest';
import { OrdersError } from './orders.error.js';
import { OrdersService } from './orders.service.js';

const userId = '00000000-0000-4000-8000-000000000001';
const productId = '00000000-0000-4000-8000-000000000002';
const presentationId = '00000000-0000-4000-8000-000000000003';
const cartId = '00000000-0000-4000-8000-000000000004';

function setup(overrides: { available?: boolean; presentationType?: 'UNIDAD' | 'CAJA'; price?: string } = {}) {
  const store = {
    listCart: vi.fn().mockResolvedValue([{ id: cartId, product_id: productId, presentation_id: presentationId, quantity: 2, added_at: '2026-12-01' }]),
    setCartItem: vi.fn(), updateCartItem: vi.fn(), removeCartItem: vi.fn(),
    createOrder: vi.fn(async (input) => ({ id: 'order-1', ...input })),
    listOrders: vi.fn(), getOrder: vi.fn(), transitionOrder: vi.fn(),
  };
  const catalog = {
    getProduct: vi.fn().mockResolvedValue({
      id: productId,
      nombre: 'Ron Sureño',
      disponible: overrides.available ?? true,
      presentaciones: [{
        id: presentationId,
        tipo: overrides.presentationType ?? 'UNIDAD',
        unidades_por_presentacion: 1,
        activo: true,
      }],
    }),
  };
  const pricing = {
    quote: vi.fn().mockResolvedValue([{
      presentation_id: presentationId,
      presentation_type: overrides.presentationType ?? 'UNIDAD',
      final_amount: overrides.price ?? '10.00',
      configured: true,
    }]),
  };
  return { service: new OrdersService(store as never, catalog as never, pricing as never), store, catalog, pricing };
}

const customer = {
  userId,
  roles: ['CUSTOMER'],
  verificationState: 'APPROVED',
  businessRequestState: null,
};

describe('OrdersService checkout', () => {
  it('quotes through MS04 and stores product, presentation, quantity, and price snapshots', async () => {
    const { service, store, pricing } = setup();
    const credentials = { cookie: 'sureno_session=customer' };

    const result = await service.checkout(customer, credentials);

    expect(pricing.quote).toHaveBeenCalledWith([presentationId], credentials);
    expect(store.createOrder).toHaveBeenCalledWith({
      userId,
      segment: 'B2C',
      total: '20.00',
      items: [{
        product_id: productId,
        product_name: 'Ron Sureño',
        presentation_id: presentationId,
        presentation_type: 'UNIDAD',
        units_per_presentation: 1,
        quantity: 2,
        unit_price: '10.00',
        line_total: '20.00',
      }],
    });
    expect(result).toMatchObject({ id: 'order-1' });
  });

  it('does not create an order when the B2C subtotal is below $20', async () => {
    const { service, store } = setup({ price: '9.99' });

    await expect(service.checkout(customer, {})).rejects.toMatchObject({
      name: 'OrdersError',
      code: 'bad_request',
      message: expect.stringContaining('$20.00'),
    });
    expect(store.createOrder).not.toHaveBeenCalled();
  });

  it('rejects an unavailable catalog product before creating an order', async () => {
    const { service, store } = setup({ available: false });

    await expect(service.checkout(customer, {})).rejects.toBeInstanceOf(OrdersError);
    expect(store.createOrder).not.toHaveBeenCalled();
  });

  it('enforces case-only purchasing for B2B accounts', async () => {
    const { service, store } = setup();
    const b2b = { ...customer, roles: ['CUSTOMER', 'CUSTOMER_B2B'], businessRequestState: 'APPROVED' };

    await expect(service.checkout(b2b, {})).rejects.toMatchObject({ code: 'bad_request' });
    expect(store.createOrder).not.toHaveBeenCalled();
  });

  it('rechecks catalog availability before an administrator confirms a request', async () => {
    const { service, store } = setup({ available: false });
    store.getOrder.mockResolvedValue({
      id: cartId,
      status: 'PENDING_REVIEW',
      items: [{ product_id: productId, presentation_id: presentationId }],
    });
    const admin = { ...customer, roles: ['ADMIN'] };

    await expect(service.changeStatus(admin, cartId, 'CONFIRMED')).rejects.toMatchObject({
      code: 'bad_request',
      message: expect.stringContaining('no está disponible'),
    });
    expect(store.transitionOrder).not.toHaveBeenCalled();
  });
});

describe('OrdersService cart and order workflows', () => {
  it('returns an empty cart without calling catalog or pricing', async () => {
    const { service, store, catalog, pricing } = setup();
    store.listCart.mockResolvedValue([]);
    await expect(service.cart(customer, {})).resolves.toEqual({ items: [], subtotal: '0.00', currency: 'USD' });
    expect(catalog.getProduct).not.toHaveBeenCalled();
    expect(pricing.quote).not.toHaveBeenCalled();
  });

  it('returns cart lines with unconfigured prices and does not require current availability', async () => {
    const { service, catalog, pricing } = setup({ available: false });
    pricing.quote.mockResolvedValue([{ presentation_id: presentationId, presentation_type: 'UNIDAD', final_amount: null, configured: false }]);
    const result = await service.cart(customer, {});
    expect(result.items[0]).toMatchObject({ product_name: 'Ron Sureño', price_configured: false, line_total: '0.00' });
  });

  it('validates role, identifiers, quantity, B2B presentation and saves valid cart items', async () => {
    const { service, store } = setup();
    await expect(service.addCartItem({ ...customer, roles: ['ADMIN'] }, { product_id: productId, presentation_id: presentationId, quantity: 1 }))
      .rejects.toMatchObject({ code: 'forbidden' });
    await expect(service.addCartItem(customer, { product_id: 'bad', presentation_id: presentationId, quantity: 1 }))
      .rejects.toMatchObject({ code: 'bad_request' });
    await expect(service.addCartItem(customer, { product_id: productId, presentation_id: presentationId, quantity: 100 }))
      .rejects.toMatchObject({ code: 'bad_request' });
    const b2b = { ...customer, roles: ['CUSTOMER_B2B'] };
    await expect(service.addCartItem(b2b, { product_id: productId, presentation_id: presentationId, quantity: 1 }))
      .rejects.toMatchObject({ code: 'bad_request' });
    const input = { product_id: productId, presentation_id: presentationId, quantity: 2 };
    store.setCartItem.mockResolvedValue({ id: cartId, ...input, added_at: 'today' });
    await expect(service.addCartItem(customer, input)).resolves.toMatchObject({ id: cartId });
    expect(store.setCartItem).toHaveBeenCalledWith(userId, input);
  });

  it('rejects unavailable products and inactive presentations when adding to cart', async () => {
    const unavailable = setup({ available: false });
    await expect(unavailable.service.addCartItem(customer, { product_id: productId, presentation_id: presentationId, quantity: 1 }))
      .rejects.toMatchObject({ code: 'bad_request', message: expect.stringContaining('no está disponible') });
    const inactive = setup();
    inactive.catalog.getProduct.mockResolvedValue({
      id: productId, nombre: 'Ron Sureño', disponible: true,
      presentaciones: [{ id: presentationId, tipo: 'UNIDAD', unidades_por_presentacion: 1, activo: false }],
    });
    await expect(inactive.service.addCartItem(customer, { product_id: productId, presentation_id: presentationId, quantity: 1 }))
      .rejects.toMatchObject({ code: 'bad_request', message: expect.stringContaining('inactiva') });
  });

  it('validates cart update and removal identifiers, quantities, existence, and success', async () => {
    const { service, store } = setup();
    await expect(service.updateCartItem(customer, 'bad', 1)).rejects.toMatchObject({ code: 'bad_request' });
    await expect(service.updateCartItem(customer, cartId, 0)).rejects.toMatchObject({ code: 'bad_request' });
    await expect(service.updateCartItem(customer, cartId, 100)).rejects.toMatchObject({ code: 'bad_request' });
    store.updateCartItem.mockResolvedValue(null);
    await expect(service.updateCartItem(customer, cartId, 2)).rejects.toMatchObject({ code: 'not_found' });
    store.updateCartItem.mockResolvedValue({ id: cartId, quantity: 3 });
    await expect(service.updateCartItem(customer, cartId, 3)).resolves.toMatchObject({ quantity: 3 });
    await expect(service.removeCartItem(customer, 'bad')).rejects.toMatchObject({ code: 'bad_request' });
    store.removeCartItem.mockResolvedValue(false);
    await expect(service.removeCartItem(customer, cartId)).rejects.toMatchObject({ code: 'not_found' });
    store.removeCartItem.mockResolvedValue(true);
    await expect(service.removeCartItem(customer, cartId)).resolves.toEqual({ removed: true });
  });

  it('rejects empty, oversized, unpriced, mismatched, and invalid catalog checkouts', async () => {
    const empty = setup();
    empty.store.listCart.mockResolvedValue([]);
    await expect(empty.service.checkout(customer, {})).rejects.toMatchObject({ code: 'bad_request' });
    const tooMany = setup();
    tooMany.store.listCart.mockResolvedValue(Array.from({ length: 101 }, () => ({ product_id: productId, presentation_id: presentationId, quantity: 1 })));
    await expect(tooMany.service.checkout(customer, {})).rejects.toMatchObject({ code: 'bad_request' });
    const unpriced = setup();
    unpriced.pricing.quote.mockResolvedValue([]);
    await expect(unpriced.service.checkout(customer, {})).rejects.toMatchObject({ code: 'bad_request' });
    const mismatched = setup();
    mismatched.pricing.quote.mockResolvedValue([{ presentation_id: presentationId, presentation_type: 'CAJA', final_amount: '10.00', configured: true }]);
    await expect(mismatched.service.checkout(customer, {})).rejects.toMatchObject({ code: 'unavailable' });
    const invalid = setup();
    invalid.catalog.getProduct.mockRejectedValue(new Error('network'));
    await expect(invalid.service.checkout(customer, {})).rejects.toMatchObject({ code: 'unavailable', message: expect.stringContaining('MS02') });
    const existingError = setup();
    existingError.catalog.getProduct.mockRejectedValue(new OrdersError('bad_request', 'catalog validation'));
    await expect(existingError.service.checkout(customer, {})).rejects.toMatchObject({ code: 'bad_request', message: 'catalog validation' });
  });

  it('rejects missing presentation and supports an approved B2B case checkout', async () => {
    const missing = setup();
    missing.catalog.getProduct.mockResolvedValue({ id: productId, nombre: 'Ron', disponible: true, presentaciones: [] });
    await expect(missing.service.checkout(customer, {})).rejects.toMatchObject({ code: 'bad_request' });
    const b2b = setup({ presentationType: 'CAJA', price: '24.00' });
    const business = { ...customer, roles: ['CUSTOMER_B2B'], businessRequestState: 'APPROVED' };
    await expect(b2b.service.checkout(business, {})).resolves.toMatchObject({ segment: 'B2B' });
  });

  it('retrieves orders with ownership rules and provides the staff queue', async () => {
    const { service, store } = setup();
    await expect(service.getOrder(customer, 'bad')).rejects.toMatchObject({ code: 'bad_request' });
    store.getOrder.mockResolvedValue({ id: cartId });
    await expect(service.getOrder(customer, cartId)).resolves.toMatchObject({ id: cartId });
    expect(store.getOrder).toHaveBeenLastCalledWith(cartId, userId);
    const admin = { ...customer, roles: ['ADMIN'] };
    await expect(service.getOrder(admin, cartId)).resolves.toMatchObject({ id: cartId });
    expect(store.getOrder).toHaveBeenLastCalledWith(cartId, undefined);
    store.getOrder.mockResolvedValue(null);
    await expect(service.getOrder(customer, cartId)).rejects.toMatchObject({ code: 'not_found' });
    await expect(service.adminQueue(customer)).rejects.toMatchObject({ code: 'forbidden' });
    store.listOrders.mockResolvedValue([]);
    await expect(service.adminQueue({ ...customer, roles: ['DISPATCH'] })).resolves.toEqual([]);
    await expect(service.listMine(customer)).resolves.toEqual([]);
  });

  it('validates staff status changes, permissions, order contents, and transitions', async () => {
    const { service, store } = setup();
    const admin = { ...customer, roles: ['ADMIN'] };
    const dispatch = { ...customer, roles: ['DISPATCH'] };
    await expect(service.changeStatus(customer, cartId, 'CONFIRMED')).rejects.toMatchObject({ code: 'forbidden' });
    await expect(service.changeStatus(admin, cartId, 'CONFIRMED', 'x'.repeat(501))).rejects.toMatchObject({ code: 'bad_request' });
    await expect(service.changeStatus(admin, 'bad', 'CONFIRMED')).rejects.toMatchObject({ code: 'bad_request' });
    store.getOrder.mockResolvedValue(null);
    await expect(service.changeStatus(admin, cartId, 'CONFIRMED')).rejects.toMatchObject({ code: 'not_found' });
    store.getOrder.mockResolvedValue({ id: cartId, status: 'DELIVERED', items: [] });
    await expect(service.changeStatus(admin, cartId, 'PREPARING')).rejects.toMatchObject({ code: 'bad_request' });
    store.getOrder.mockResolvedValue({ id: cartId, status: 'PENDING_REVIEW', items: [] });
    await expect(service.changeStatus(dispatch, cartId, 'CONFIRMED')).rejects.toMatchObject({ code: 'forbidden' });
    await expect(service.changeStatus(admin, cartId, 'CONFIRMED')).rejects.toMatchObject({ code: 'bad_request' });
    store.getOrder.mockResolvedValue({ id: cartId, status: 'CONFIRMED', items: [] });
    store.transitionOrder.mockResolvedValue({ id: cartId, status: 'PREPARING' });
    await expect(service.changeStatus(dispatch, cartId, 'PREPARING', '  ok  ')).resolves.toMatchObject({ status: 'PREPARING' });
    expect(store.transitionOrder).toHaveBeenCalledWith({ orderId: cartId, nextStatus: 'PREPARING', actorUserId: userId, note: 'ok' });
    store.getOrder.mockResolvedValue({ id: cartId, status: 'PENDING_REVIEW', items: [] });
    await expect(service.changeStatus(admin, cartId, 'REJECTED', '   ')).resolves.toMatchObject({ id: cartId });
    expect(store.transitionOrder).toHaveBeenLastCalledWith({ orderId: cartId, nextStatus: 'REJECTED', actorUserId: userId, note: null });
  });
});
