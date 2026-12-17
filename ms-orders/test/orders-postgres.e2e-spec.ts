import { randomUUID } from 'node:crypto';
import { DataSource } from 'typeorm';
import { OrdersError } from '../src/orders/application/orders.error.js';
import { CreateOrders1700000000000 } from '../src/orders/infrastructure/postgres/create-orders.js';
import { PostgresOrdersStore } from '../src/orders/infrastructure/postgres/postgres-orders.store.js';

describe('MS03 PostgreSQL persistence', () => {
  let dataSource: DataSource;
  let store: PostgresOrdersStore;
  const userId = randomUUID();
  const productId = randomUUID();
  const presentationId = randomUUID();

  beforeAll(async () => {
    dataSource = new DataSource({
      type: 'postgres',
      host: process.env.ORDERS_DB_HOST ?? '127.0.0.1',
      port: Number(process.env.ORDERS_DB_PORT ?? 5432),
      username: process.env.ORDERS_DB_USER ?? 'orders_app',
      password: process.env.ORDERS_DB_PASSWORD,
      database: process.env.ORDERS_DB_NAME ?? 'orders_db',
      entities: [],
      migrations: [CreateOrders1700000000000],
      migrationsRun: true,
      synchronize: false,
    });
    await dataSource.initialize();
    store = new PostgresOrdersStore(dataSource);
  }, 60000);

  afterAll(async () => {
    if (dataSource?.isInitialized) {
      await dataSource.query('DELETE FROM customer_order WHERE user_id = $1', [userId]);
      await dataSource.query('DELETE FROM cart_item WHERE user_id = $1', [userId]);
      await dataSource.destroy();
    }
  });

  it('persists cart, creates order snapshots atomically, clears cart, and audits status transitions', async () => {
    await store.setCartItem(userId, { product_id: productId, presentation_id: presentationId, quantity: 1 });
    await store.setCartItem(userId, { product_id: productId, presentation_id: presentationId, quantity: 1 });
    expect(await store.listCart(userId)).toMatchObject([{ quantity: 2 }]);

    const order = await store.createOrder({
      userId,
      segment: 'B2B',
      total: '24.00',
      items: [{
        product_id: productId,
        product_name: 'Ron Sureño',
        presentation_id: presentationId,
        presentation_type: 'CAJA',
        units_per_presentation: 12,
        quantity: 2,
        unit_price: '12.00',
        line_total: '24.00',
      }],
    });

    expect(order).toMatchObject({ status: 'PENDING_REVIEW', total: '24.00', customer_segment: 'B2B' });
    expect(order.items).toEqual([expect.objectContaining({ product_name: 'Ron Sureño', unit_price: '12.00', quantity: 2 })]);
    expect(order.history).toHaveLength(1);
    expect(await store.listCart(userId)).toHaveLength(0);

    const confirmed = await store.transitionOrder({
      orderId: String(order.id),
      nextStatus: 'CONFIRMED',
      actorUserId: userId,
      note: 'Disponibilidad revisada',
    });
    expect(confirmed?.status).toBe('CONFIRMED');
    expect(confirmed?.history).toHaveLength(2);
    await expect(store.transitionOrder({
      orderId: String(order.id),
      nextStatus: 'DELIVERED',
      actorUserId: userId,
      note: null,
    })).rejects.toBeInstanceOf(OrdersError);
  }, 60000);
});
