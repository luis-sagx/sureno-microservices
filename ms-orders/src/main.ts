import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { OrdersErrorFilter } from './orders/orders-error.filter.js';

const app = await NestFactory.create(AppModule);
app.useGlobalFilters(new OrdersErrorFilter());
await app.listen(process.env.PORT ?? 3003);
