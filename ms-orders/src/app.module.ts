import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { OrdersService } from './orders/application/orders.service.js';
import { CatalogHttpAdapter, PricingHttpAdapter, SessionHttpAdapter } from './orders/infrastructure/http/order-http-clients.js';
import { PostgresOrdersStore } from './orders/infrastructure/postgres/postgres-orders.store.js';
import { CreateOrders1700000000000 } from './orders/infrastructure/postgres/create-orders.js';
import { OrdersController } from './orders/orders.controller.js';
import { OrdersSessionGuard } from './orders/orders-session.guard.js';
import { ORDERS_CATALOG_PORT, ORDERS_PRICING_PORT, ORDERS_SERVICE, ORDERS_SESSION_PORT, ORDERS_STORE } from './orders/orders.tokens.js';
import { AppController } from './app.controller.js';

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'postgres',
      host: process.env.ORDERS_DB_HOST ?? 'localhost',
      port: Number(process.env.ORDERS_DB_PORT ?? process.env.POSTGRES_PORT ?? 5432),
      username: process.env.ORDERS_DB_USER ?? 'orders_app',
      password: process.env.ORDERS_DB_PASSWORD,
      database: process.env.ORDERS_DB_NAME ?? 'orders_db',
      entities: [],
      migrations: [CreateOrders1700000000000],
      migrationsRun: true,
      synchronize: false,
    }),
  ],
  controllers: [AppController, OrdersController],
  providers: [
    OrdersSessionGuard,
    { provide: ORDERS_STORE, useClass: PostgresOrdersStore },
    { provide: ORDERS_CATALOG_PORT, useFactory: () => new CatalogHttpAdapter() },
    { provide: ORDERS_PRICING_PORT, useFactory: () => new PricingHttpAdapter() },
    { provide: ORDERS_SESSION_PORT, useFactory: () => new SessionHttpAdapter() },
    {
      provide: ORDERS_SERVICE,
      useFactory: (store, catalog, pricing) => new OrdersService(store, catalog, pricing),
      inject: [ORDERS_STORE, ORDERS_CATALOG_PORT, ORDERS_PRICING_PORT],
    },
  ],
})
export class AppModule {}
