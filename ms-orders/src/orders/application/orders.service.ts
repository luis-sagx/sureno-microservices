import {
  assertCanCheckout,
  assertStatusTransition,
  customerSegment,
  fromCents,
  toCents,
  type CustomerProfile,
  type OrderStatus,
} from '../domain/order-rules.js';
import type {
  CatalogPort,
  OrdersStore,
  PricingPort,
  RequestCredentials,
} from './orders.ports.js';
import { OrdersError } from './orders.error.js';

const UUID_PATTERN = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

export class OrdersService {
  constructor(
    private readonly store: OrdersStore,
    private readonly catalog: CatalogPort,
    private readonly pricing: PricingPort,
  ) {}

  async cart(profile: CustomerProfile, credentials: RequestCredentials) {
    const items = await this.store.listCart(profile.userId);
    if (!items.length) return { items: [], subtotal: '0.00', currency: 'USD' };
    const prepared = await this.prepareCart(items, credentials, false);
    return {
      items: prepared.items.map((item) => ({
        id: item.cart.id,
        product_id: item.cart.product_id,
        product_name: item.product.nombre,
        presentation_id: item.cart.presentation_id,
        presentation_type: item.presentation.tipo,
        units_per_presentation: item.presentation.unidades_por_presentacion,
        quantity: item.cart.quantity,
        unit_price: item.unitPrice,
        line_total: item.lineTotal,
        price_configured: item.configured,
      })),
      subtotal: prepared.total,
      currency: 'USD',
    };
  }

  async addCartItem(profile: CustomerProfile, input: { product_id: string; presentation_id: string; quantity: number }) {
    if (!profile.roles.some((role) => role === 'CUSTOMER' || role === 'CUSTOMER_B2B')) {
      throw new OrdersError('forbidden', 'Solo los clientes pueden administrar un carrito de compra.');
    }
    this.validateCartInput(input.product_id, input.presentation_id, input.quantity);
    const { presentation } = await this.validatePresentation(input.product_id, input.presentation_id);
    if (profile.roles.includes('CUSTOMER_B2B') && presentation.tipo !== 'CAJA') {
      throw new OrdersError('bad_request', 'Los clientes B2B pueden agregar únicamente cajas completas.');
    }
    return this.store.setCartItem(profile.userId, input);
  }

  async updateCartItem(profile: CustomerProfile, itemId: string, quantity: number) {
    if (!UUID_PATTERN.test(itemId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new OrdersError('bad_request', 'El producto o la cantidad del carrito no son válidos.');
    }
    const item = await this.store.updateCartItem(profile.userId, itemId, quantity);
    if (!item) throw new OrdersError('not_found', 'No se encontró ese producto en tu carrito.');
    return item;
  }

  async removeCartItem(profile: CustomerProfile, itemId: string) {
    if (!UUID_PATTERN.test(itemId)) throw new OrdersError('bad_request', 'El identificador del carrito no es válido.');
    if (!(await this.store.removeCartItem(profile.userId, itemId))) {
      throw new OrdersError('not_found', 'No se encontró ese producto en tu carrito.');
    }
    return { removed: true };
  }

  async checkout(profile: CustomerProfile, credentials: RequestCredentials) {
    const cart = await this.store.listCart(profile.userId);
    if (!cart.length) throw new OrdersError('bad_request', 'Agrega productos antes de registrar el pedido.');
    if (cart.length > 100) throw new OrdersError('bad_request', 'Un pedido admite hasta 100 presentaciones distintas.');

    const prepared = await this.prepareCart(cart, credentials, true);
    try {
      assertCanCheckout(
        profile,
        prepared.items.map((item) => ({ presentationType: item.presentation.tipo, lineTotal: item.lineTotal })),
        prepared.total,
      );
    } catch (error) {
      throw new OrdersError('bad_request', (error as Error).message);
    }

    return this.store.createOrder({
      userId: profile.userId,
      segment: customerSegment(profile),
      total: prepared.total,
      items: prepared.items.map((item) => ({
        product_id: item.product.id,
        product_name: item.product.nombre,
        presentation_id: item.presentation.id,
        presentation_type: item.presentation.tipo,
        units_per_presentation: item.presentation.unidades_por_presentacion,
        quantity: item.cart.quantity,
        unit_price: item.unitPrice,
        line_total: item.lineTotal,
      })),
    });
  }

  listMine(profile: CustomerProfile) {
    return this.store.listOrders(profile.userId);
  }

  async getOrder(profile: CustomerProfile, orderId: string) {
    if (!UUID_PATTERN.test(orderId)) throw new OrdersError('bad_request', 'El identificador del pedido no es válido.');
    const staff = profile.roles.includes('ADMIN') || profile.roles.includes('DISPATCH');
    const order = await this.store.getOrder(orderId, staff ? undefined : profile.userId);
    if (!order) throw new OrdersError('not_found', 'No se encontró el pedido.');
    return order;
  }

  async adminQueue(profile: CustomerProfile) {
    this.requireStaff(profile);
    return this.store.listOrders();
  }

  async changeStatus(
    profile: CustomerProfile,
    orderId: string,
    nextStatus: OrderStatus,
    note?: string,
  ) {
    this.requireStaff(profile);
    if (note && note.length > 500) throw new OrdersError('bad_request', 'La nota admite hasta 500 caracteres.');
    if (!UUID_PATTERN.test(orderId)) throw new OrdersError('bad_request', 'El identificador del pedido no es válido.');
    const order = await this.store.getOrder(orderId);
    if (!order) throw new OrdersError('not_found', 'No se encontró el pedido.');
    const current = order.status as OrderStatus;
    try {
      assertStatusTransition(current, nextStatus);
    } catch (error) {
      throw new OrdersError('bad_request', (error as Error).message);
    }
    if (current === 'PENDING_REVIEW' && !profile.roles.includes('ADMIN')) {
      throw new OrdersError('forbidden', 'Solo un administrador puede confirmar o rechazar solicitudes.');
    }
    if (nextStatus === 'CONFIRMED') {
      const items = order.items as Array<{ product_id: string; presentation_id: string }> | undefined;
      if (!items?.length) throw new OrdersError('bad_request', 'El pedido no contiene productos para revisar.');
      for (const item of items) await this.validatePresentation(item.product_id, item.presentation_id);
    }
    return this.store.transitionOrder({
      orderId,
      nextStatus,
      actorUserId: profile.userId,
      note: note?.trim() || null,
    });
  }

  private requireStaff(profile: CustomerProfile) {
    if (!profile.roles.some((role) => role === 'ADMIN' || role === 'DISPATCH')) {
      throw new OrdersError('forbidden', 'Se requiere rol ADMIN o DISPATCH.');
    }
  }

  private validateCartInput(productId: string, presentationId: string, quantity: number) {
    if (!UUID_PATTERN.test(productId) || !UUID_PATTERN.test(presentationId) || !Number.isInteger(quantity) || quantity < 1 || quantity > 99) {
      throw new OrdersError('bad_request', 'Incluye un producto, presentación y cantidad válidos (1 a 99).');
    }
  }

  private async validatePresentation(productId: string, presentationId: string) {
    const product = await this.getProduct(productId);
    if (!product.disponible) throw new OrdersError('bad_request', `${product.nombre} no está disponible actualmente.`);
    const presentation = product.presentaciones.find((candidate) => candidate.id === presentationId && candidate.activo);
    if (!presentation) throw new OrdersError('bad_request', 'La presentación no existe o está inactiva para ese producto.');
    return { product, presentation };
  }

  private async prepareCart(cart: Awaited<ReturnType<OrdersStore['listCart']>>, credentials: RequestCredentials, requireAvailable: boolean) {
    const products = await Promise.all(cart.map((item) => this.getProduct(item.product_id)));
    const prepared = cart.map((item, index) => {
      const product = products[index];
      const presentation = product.presentaciones.find((candidate) => candidate.id === item.presentation_id && candidate.activo);
      if (!presentation) throw new OrdersError('bad_request', `La presentación de ${product.nombre} ya no está disponible.`);
      if (requireAvailable && !product.disponible) throw new OrdersError('bad_request', `${product.nombre} no está disponible actualmente.`);
      return { cart: item, product, presentation, unitPrice: '0.00', lineTotal: '0.00', configured: false };
    });
    const quotes = await this.pricing.quote(prepared.map((item) => item.presentation.id), credentials);
    const quoteById = new Map(quotes.map((quote) => [quote.presentation_id, quote]));
    let totalCents = 0;
    for (const item of prepared) {
      const quote = quoteById.get(item.presentation.id);
      if (!quote?.configured || quote.final_amount === null) {
        if (requireAvailable) throw new OrdersError('bad_request', `No hay precio configurado para ${item.product.nombre}.`);
        continue;
      }
      if (quote.presentation_type !== item.presentation.tipo) {
        throw new OrdersError('unavailable', 'MS04 devolvió un tipo de presentación que no coincide con MS02.');
      }
      const unitCents = toCents(quote.final_amount);
      const lineCents = unitCents * item.cart.quantity;
      item.unitPrice = fromCents(unitCents);
      item.lineTotal = fromCents(lineCents);
      item.configured = true;
      totalCents += lineCents;
    }
    return { items: prepared, total: fromCents(totalCents) };
  }

  private async getProduct(productId: string) {
    try {
      return await this.catalog.getProduct(productId);
    } catch (error) {
      if (error instanceof OrdersError) throw error;
      throw new OrdersError('unavailable', 'No se pudo validar un producto con MS02.');
    }
  }
}
