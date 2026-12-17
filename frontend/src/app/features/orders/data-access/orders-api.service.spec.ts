import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { OrdersApiService } from './orders-api.service';

describe('OrdersApiService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('submits the authenticated cart as an order', () => {
    let result: unknown;
    TestBed.inject(OrdersApiService).checkout().subscribe((value) => result = value);
    const request = http.expectOne('/api/orders');
    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ id: 'order-1', status: 'PENDING_REVIEW' });
    expect(result).toEqual(expect.objectContaining({ id: 'order-1' }));
  });
});
