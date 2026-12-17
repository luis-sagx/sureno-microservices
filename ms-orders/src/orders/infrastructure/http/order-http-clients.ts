import type {
  CatalogPort,
  CatalogProduct,
  PriceQuote,
  PricingPort,
  RequestCredentials,
  SessionPort,
} from '../../application/orders.ports.js';
import { OrdersError } from '../../application/orders.error.js';
import type { CustomerProfile } from '../../domain/order-rules.js';

export class SessionHttpAdapter implements SessionPort {
  constructor(private readonly baseUrl = process.env.AUTH_SERVICE_URL ?? 'http://localhost:3001') {}

  async authenticate(credentials: RequestCredentials): Promise<{ profile: CustomerProfile; refreshedCookie?: string }> {
    if (!credentials.cookie && !credentials.authorization) {
      throw new OrdersError('unauthorized', 'Debes iniciar sesión.');
    }
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/sessions/me`, {
        headers: this.headers(credentials),
        signal: AbortSignal.timeout(3000),
      });
    } catch {
      throw new OrdersError('unavailable', 'No se pudo conectar con MS01.');
    }
    const refreshedCookie = response.headers.get('set-cookie') ?? undefined;
    if (response.status === 401) throw new OrdersError('unauthorized', 'La sesión no es válida o ha expirado.');
    if (!response.ok) throw new OrdersError('unavailable', 'MS01 no pudo validar la sesión.');
    const principal = await response.json() as Record<string, unknown>;
    if (
      typeof principal.userId !== 'string' ||
      !Array.isArray(principal.roles) ||
      !principal.roles.every((role) => typeof role === 'string') ||
      typeof principal.estado_verificacion !== 'string' ||
      (principal.estado_solicitud !== null && typeof principal.estado_solicitud !== 'string')
    ) {
      throw new OrdersError('unavailable', 'MS01 devolvió datos de sesión incompletos.');
    }
    return {
      profile: {
        userId: principal.userId,
        roles: principal.roles as string[],
        verificationState: principal.estado_verificacion,
        businessRequestState: principal.estado_solicitud as string | null,
      },
      refreshedCookie,
    };
  }

  private headers(credentials: RequestCredentials): HeadersInit {
    return {
      ...(credentials.cookie ? { cookie: credentials.cookie } : {}),
      ...(credentials.authorization ? { authorization: credentials.authorization } : {}),
    };
  }
}

export class CatalogHttpAdapter implements CatalogPort {
  constructor(private readonly baseUrl = process.env.CATALOG_SERVICE_URL ?? 'http://localhost:3002') {}

  async getProduct(productId: string): Promise<CatalogProduct> {
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl.replace(/\/$/, '')}/catalog/products/${encodeURIComponent(productId)}`, {
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      throw new OrdersError('unavailable', 'No se pudo conectar con MS02.');
    }
    if (response.status === 404) throw new OrdersError('bad_request', 'El producto no existe o está inactivo en el catálogo.');
    if (!response.ok) throw new OrdersError('unavailable', 'MS02 no pudo validar el producto.');
    const product = await response.json() as CatalogProduct;
    if (!product || typeof product.id !== 'string' || typeof product.nombre !== 'string' || !Array.isArray(product.presentaciones)) {
      throw new OrdersError('unavailable', 'MS02 devolvió un producto con formato inválido.');
    }
    return product;
  }
}

export class PricingHttpAdapter implements PricingPort {
  constructor(private readonly baseUrl = process.env.PRICING_SERVICE_URL ?? 'http://localhost:3004') {}

  async quote(presentationIds: string[], credentials: RequestCredentials): Promise<PriceQuote[]> {
    if (!presentationIds.length) return [];
    if (presentationIds.length > 100) throw new OrdersError('bad_request', 'MS04 admite hasta 100 presentaciones por cotización.');
    const url = new URL(`${this.baseUrl.replace(/\/$/, '')}/prices/quotes`);
    url.searchParams.set('presentation_ids', presentationIds.join(','));
    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          ...(credentials.cookie ? { cookie: credentials.cookie } : {}),
          ...(credentials.authorization ? { authorization: credentials.authorization } : {}),
        },
        signal: AbortSignal.timeout(4000),
      });
    } catch {
      throw new OrdersError('unavailable', 'No se pudo conectar con MS04.');
    }
    if (!response.ok) throw new OrdersError('unavailable', 'MS04 no pudo cotizar los productos del pedido.');
    const payload = await response.json() as { items?: PriceQuote[] };
    if (!Array.isArray(payload.items)) throw new OrdersError('unavailable', 'MS04 devolvió una cotización inválida.');
    return payload.items;
  }
}
