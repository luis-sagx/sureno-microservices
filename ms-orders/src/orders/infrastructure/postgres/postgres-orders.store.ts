import { Injectable } from '@nestjs/common';
import { DataSource, EntityManager } from 'typeorm';
import type {
  CartItemRecord,
  OrdersStore,
} from '../../application/orders.ports.js';
import type { OrderStatus, PresentationType } from '../../domain/order-rules.js';
import { assertStatusTransition } from '../../domain/order-rules.js';
import { OrdersError } from '../../application/orders.error.js';

type OrderRow = Record<string, unknown> & { id: string };

@Injectable()
export class PostgresOrdersStore implements OrdersStore {
  constructor(private readonly dataSource: DataSource) {}

  async listCart(userId: string): Promise<CartItemRecord[]> {
    return this.dataSource.query(
      `SELECT id, product_id, presentation_id, quantity, added_at
       FROM cart_item WHERE user_id = $1 ORDER BY added_at, id`,
      [userId],
    );
  }

  async setCartItem(
    userId: string,
    item: Omit<CartItemRecord, 'id' | 'added_at'>,
  ): Promise<CartItemRecord> {
    const [saved] = await this.dataSource.query(
      `INSERT INTO cart_item (user_id, product_id, presentation_id, quantity)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (user_id, presentation_id)
       DO UPDATE SET product_id = EXCLUDED.product_id,
                     quantity = LEAST(cart_item.quantity + EXCLUDED.quantity, 99),
                     added_at = CURRENT_TIMESTAMP
       RETURNING id, product_id, presentation_id, quantity, added_at`,
      [userId, item.product_id, item.presentation_id, item.quantity],
    );
    return saved;
  }

  async updateCartItem(userId: string, itemId: string, quantity: number): Promise<CartItemRecord | null> {
    const [saved] = await this.dataSource.query(
      `UPDATE cart_item SET quantity = $3
       WHERE id = $1 AND user_id = $2
       RETURNING id, product_id, presentation_id, quantity, added_at`,
      [itemId, userId, quantity],
    );
    return saved ?? null;
  }

  async removeCartItem(userId: string, itemId: string): Promise<boolean> {
    const removed = await this.dataSource.query(
      'DELETE FROM cart_item WHERE id = $1 AND user_id = $2 RETURNING id',
      [itemId, userId],
    );
    return removed.length > 0;
  }

  async createOrder(input: {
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
  }): Promise<Record<string, unknown>> {
    const orderId = await this.dataSource.transaction(async (manager) => {
      const [order] = await manager.query(
        `INSERT INTO customer_order (user_id, customer_segment, status, total)
         VALUES ($1, $2, 'PENDING_REVIEW', $3) RETURNING id`,
        [input.userId, input.segment, input.total],
      );
      for (const item of input.items) {
        await manager.query(
          `INSERT INTO order_item
           (order_id, product_id, product_name, presentation_id, presentation_type,
            units_per_presentation, quantity, unit_price, line_total)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [order.id, item.product_id, item.product_name, item.presentation_id,
            item.presentation_type, item.units_per_presentation, item.quantity,
            item.unit_price, item.line_total],
        );
      }
      await manager.query(
        `INSERT INTO order_status_history (order_id, previous_status, new_status, actor_user_id, note)
         VALUES ($1, NULL, 'PENDING_REVIEW', $2, 'Solicitud registrada por el cliente')`,
        [order.id, input.userId],
      );
      await manager.query('DELETE FROM cart_item WHERE user_id = $1', [input.userId]);
      return order.id as string;
    });
    return (await this.getOrder(orderId))!;
  }

  async listOrders(userId?: string): Promise<Record<string, unknown>[]> {
    const orders = (userId
      ? await this.dataSource.query(
          'SELECT * FROM customer_order WHERE user_id = $1 ORDER BY created_at DESC', [userId],
        )
      : await this.dataSource.query('SELECT * FROM customer_order ORDER BY created_at DESC')) as OrderRow[];
    return Promise.all(orders.map((order) => this.hydrate(this.dataSource.manager, order)));
  }

  async getOrder(orderId: string, userId?: string): Promise<Record<string, unknown> | null> {
    const rows = (userId
      ? await this.dataSource.query('SELECT * FROM customer_order WHERE id = $1 AND user_id = $2', [orderId, userId])
      : await this.dataSource.query('SELECT * FROM customer_order WHERE id = $1', [orderId])) as OrderRow[];
    return rows[0] ? this.hydrate(this.dataSource.manager, rows[0]) : null;
  }

  async transitionOrder(input: {
    orderId: string;
    nextStatus: OrderStatus;
    actorUserId: string;
    note: string | null;
  }): Promise<Record<string, unknown> | null> {
    const found = await this.dataSource.transaction(async (manager) => {
      const [current] = await manager.query('SELECT * FROM customer_order WHERE id = $1 FOR UPDATE', [input.orderId]);
      if (!current) return false;
      try {
        assertStatusTransition(current.status as OrderStatus, input.nextStatus);
      } catch (error) {
        throw new OrdersError('bad_request', error instanceof Error ? error.message : 'Cambio de estado no permitido.');
      }
      await manager.query(
        'UPDATE customer_order SET status = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $1',
        [input.orderId, input.nextStatus],
      );
      await manager.query(
        `INSERT INTO order_status_history (order_id, previous_status, new_status, actor_user_id, note)
         VALUES ($1, $2, $3, $4, $5)`,
        [input.orderId, current.status, input.nextStatus, input.actorUserId, input.note],
      );
      return true;
    });
    return found ? this.getOrder(input.orderId) : null;
  }

  private async hydrate(manager: EntityManager, order: OrderRow): Promise<Record<string, unknown>> {
    const [items, history] = await Promise.all([
      manager.query('SELECT * FROM order_item WHERE order_id = $1 ORDER BY id', [order.id]),
      manager.query('SELECT * FROM order_status_history WHERE order_id = $1 ORDER BY changed_at, id', [order.id]),
    ]);
    return { ...order, items, history };
  }
}
