import { Catch, ExceptionFilter, ArgumentsHost, HttpStatus } from '@nestjs/common';
import type { Request, Response } from 'express';
import { OrdersError } from './application/orders.error.js';

const statusByCode: Record<OrdersError['code'], number> = {
  bad_request: HttpStatus.BAD_REQUEST,
  unauthorized: HttpStatus.UNAUTHORIZED,
  forbidden: HttpStatus.FORBIDDEN,
  not_found: HttpStatus.NOT_FOUND,
  unavailable: HttpStatus.SERVICE_UNAVAILABLE,
};

@Catch(OrdersError)
export class OrdersErrorFilter implements ExceptionFilter {
  catch(error: OrdersError, host: ArgumentsHost) {
    const context = host.switchToHttp();
    const response = context.getResponse<Response>();
    const request = context.getRequest<Request>();
    response.status(statusByCode[error.code]).json({
      statusCode: statusByCode[error.code],
      message: error.message,
      path: request.url,
    });
  }
}
