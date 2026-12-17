import { CanActivate, ExecutionContext, Inject, Injectable } from '@nestjs/common';
import type { Request, Response } from 'express';
import type { SessionPort, RequestCredentials } from './application/orders.ports.js';
import type { CustomerProfile } from './domain/order-rules.js';
import { ORDERS_SESSION_PORT } from './orders.tokens.js';

export type OrdersRequest = Request & {
  ordersPrincipal?: CustomerProfile;
  ordersCredentials?: RequestCredentials;
};

@Injectable()
export class OrdersSessionGuard implements CanActivate {
  constructor(@Inject(ORDERS_SESSION_PORT) private readonly sessions: SessionPort) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<OrdersRequest>();
    const response = context.switchToHttp().getResponse<Response>();
    const credentials: RequestCredentials = {
      cookie: request.headers.cookie,
      authorization: request.headers.authorization,
    };
    const { profile, refreshedCookie } = await this.sessions.authenticate(credentials);
    request.ordersPrincipal = profile;
    request.ordersCredentials = credentials;
    if (refreshedCookie) response.setHeader('Set-Cookie', refreshedCookie);
    return true;
  }
}
