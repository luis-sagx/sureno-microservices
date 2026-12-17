import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import type { CustomerProfile, OrderStatus } from './domain/order-rules.js';
import type { OrdersService } from './application/orders.service.js';
import { OrdersError } from './application/orders.error.js';
import { ORDERS_SERVICE } from './orders.tokens.js';
import { OrdersSessionGuard, type OrdersRequest } from './orders-session.guard.js';

const ORDER_STATUSES: readonly OrderStatus[] = [
  'PENDING_REVIEW', 'CONFIRMED', 'REJECTED', 'PREPARING', 'READY_FOR_DELIVERY', 'DELIVERED',
];

@Controller('orders')
@UseGuards(OrdersSessionGuard)
export class OrdersController {
  constructor(@Inject(ORDERS_SERVICE) private readonly orders: OrdersService) {}

  @Get('cart')
  getCart(@Req() request: OrdersRequest) {
    return this.orders.cart(this.profile(request), this.credentials(request));
  }

  @Post('cart/items')
  addCartItem(@Req() request: OrdersRequest, @Body() body: Record<string, unknown>) {
    return this.orders.addCartItem(this.profile(request), {
      product_id: typeof body.product_id === 'string' ? body.product_id : '',
      presentation_id: typeof body.presentation_id === 'string' ? body.presentation_id : '',
      quantity: Number(body.quantity),
    });
  }

  @Patch('cart/items/:itemId')
  updateCartItem(@Req() request: OrdersRequest, @Param('itemId') itemId: string, @Body() body: Record<string, unknown>) {
    return this.orders.updateCartItem(this.profile(request), itemId, Number(body.quantity));
  }

  @Delete('cart/items/:itemId')
  removeCartItem(@Req() request: OrdersRequest, @Param('itemId') itemId: string) {
    return this.orders.removeCartItem(this.profile(request), itemId);
  }

  @Post()
  checkout(@Req() request: OrdersRequest) {
    return this.orders.checkout(this.profile(request), this.credentials(request));
  }

  @Get('admin/queue')
  adminQueue(@Req() request: OrdersRequest) {
    return this.orders.adminQueue(this.profile(request));
  }

  @Patch('admin/:orderId/status')
  changeStatus(
    @Req() request: OrdersRequest,
    @Param('orderId') orderId: string,
    @Body() body: Record<string, unknown>,
  ) {
    const status = typeof body.status === 'string' ? body.status : '';
    if (!ORDER_STATUSES.includes(status as OrderStatus)) {
      throw new OrdersError('bad_request', 'El estado de pedido no es válido.');
    }
    return this.orders.changeStatus(
      this.profile(request),
      orderId,
      status as OrderStatus,
      typeof body.note === 'string' ? body.note : undefined,
    );
  }

  @Get()
  listMine(@Req() request: OrdersRequest) {
    return this.orders.listMine(this.profile(request));
  }

  @Get(':orderId')
  getOrder(@Req() request: OrdersRequest, @Param('orderId') orderId: string) {
    return this.orders.getOrder(this.profile(request), orderId);
  }

  private profile(request: OrdersRequest): CustomerProfile {
    return request.ordersPrincipal!;
  }

  private credentials(request: OrdersRequest) {
    return request.ordersCredentials!;
  }
}
