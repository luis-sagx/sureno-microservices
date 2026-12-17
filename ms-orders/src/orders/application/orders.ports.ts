import type { CustomerProfile, OrderStatus, PresentationType } from '../domain/order-rules.js';

export interface CartItemRecord {
  id: string;
  product_id: string;
  presentation_id: string;
  quantity: number;
  added_at: string;
}

export interface CatalogProduct {
  id: string;
  nombre: string;
  disponible: boolean;
  presentaciones: Array<{
    id: string;
    tipo: PresentationType;
    unidades_por_presentacion: number;
    activo: boolean;
  }>;
}

export interface PriceQuote {
  presentation_id: string;
  presentation_type: PresentationType;
  final_amount: string | null;
  configured: boolean;
}

export interface RequestCredentials {
  cookie?: string;
  authorization?: string;
}

export interface OrdersStore {
  listCart(userId: string): Promise<CartItemRecord[]>;
  setCartItem(userId: string, item: Omit<CartItemRecord, 'id' | 'added_at'>): Promise<CartItemRecord>;
  updateCartItem(userId: string, itemId: string, quantity: number): Promise<CartItemRecord | null>;
  removeCartItem(userId: string, itemId: string): Promise<boolean>;
  createOrder(input: {
    userId: string;
    segment: 'B2B' | 'B2C';
    total: string;
    items: Array<{
      product_id: string;
      product_name: string;
      presentation_id: string;
      presentation_type: PresentationType;
      units_per_presentation: number;
      quantity: number;
      unit_price: string;
      line_total: string;
    }>;
  }): Promise<Record<string, unknown>>;
  listOrders(userId?: string): Promise<Record<string, unknown>[]>;
  getOrder(orderId: string, userId?: string): Promise<Record<string, unknown> | null>;
  transitionOrder(input: {
    orderId: string;
    nextStatus: OrderStatus;
    actorUserId: string;
    note: string | null;
  }): Promise<Record<string, unknown> | null>;
}

export interface CatalogPort {
  getProduct(productId: string): Promise<CatalogProduct>;
}

export interface PricingPort {
  quote(presentationIds: string[], credentials: RequestCredentials): Promise<PriceQuote[]>;
}

export interface SessionPort {
  authenticate(credentials: RequestCredentials): Promise<{ profile: CustomerProfile; refreshedCookie?: string }>;
}
