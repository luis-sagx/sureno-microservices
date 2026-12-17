import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types.js';
import { OrdersError } from '../src/orders/application/orders.error.js';
import { OrdersController } from '../src/orders/orders.controller.js';
import { OrdersSessionGuard } from '../src/orders/orders-session.guard.js';
import { ORDERS_SERVICE, ORDERS_SESSION_PORT } from '../src/orders/orders.tokens.js';
import { OrdersErrorFilter } from '../src/orders/orders-error.filter.js';

describe('MS03 orders API', () => {
  let app: INestApplication<App>;
  const profile = {
    userId: '00000000-0000-4000-8000-000000000001',
    roles: ['CUSTOMER'],
    verificationState: 'APPROVED',
    businessRequestState: null,
  };
  const orders = {
    cart: vi.fn(async () => ({ items: [], subtotal: '0.00', currency: 'USD' })),
    addCartItem: vi.fn(async () => ({ id: 'cart-item-1' })),
    updateCartItem: vi.fn(),
    removeCartItem: vi.fn(),
    checkout: vi.fn(async () => ({ id: 'order-1', status: 'PENDING_REVIEW', total: '20.00' })),
    listMine: vi.fn(async () => []),
    getOrder: vi.fn(),
    adminQueue: vi.fn(),
    changeStatus: vi.fn(),
  };

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      controllers: [OrdersController],
      providers: [
        OrdersSessionGuard,
        { provide: ORDERS_SESSION_PORT, useValue: { authenticate: vi.fn(async () => ({ profile })) } },
        { provide: ORDERS_SERVICE, useValue: orders },
      ],
    }).compile();
    app = moduleFixture.createNestApplication();
    app.useGlobalFilters(new OrdersErrorFilter());
    await app.init();
  });

  afterAll(async () => app?.close());

  it('authenticates the customer and forwards the session to checkout pricing', async () => {
    await request(app.getHttpServer())
      .post('/orders')
      .set('Cookie', 'sureno_session=customer-token')
      .expect(201)
      .expect(({ body }) => expect(body).toMatchObject({ status: 'PENDING_REVIEW', total: '20.00' }));

    expect(orders.checkout).toHaveBeenCalledWith(profile, { cookie: 'sureno_session=customer-token' });
  });

  it('maps a missing session to 401 before entering the order use case', async () => {
    const sessions = app.get(ORDERS_SESSION_PORT);
    vi.mocked(sessions.authenticate).mockRejectedValueOnce(new OrdersError('unauthorized', 'Debes iniciar sesión.'));

    await request(app.getHttpServer()).get('/orders').expect(401);
  });
});
