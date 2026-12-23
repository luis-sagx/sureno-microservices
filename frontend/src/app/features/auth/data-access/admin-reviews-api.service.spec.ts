import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminReviewsApiService } from './admin-reviews-api.service';

describe('AdminReviewsApiService', () => {
  let api: AdminReviewsApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(AdminReviewsApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads pending business account reviews with the session cookie', () => {
    api.listPending().subscribe();
    const request = http.expectOne('/api/auth/identity/admin/pending-reviews');
    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    request.flush({ business_accounts: [] });
  });

  it('submits business account decisions with credentials', () => {
    api.reviewBusinessAccount('business-1', 'REJECTED', 'Falta documentación').subscribe();
    const business = http.expectOne('/api/auth/identity/admin/business-accounts/business-1/review');
    expect(business.request.method).toBe('PATCH');
    expect(business.request.body).toEqual({ decision: 'REJECTED', reason: 'Falta documentación' });
    expect(business.request.withCredentials).toBe(true);
    business.flush({ business_account_id: 'business-1', estado_solicitud: 'REJECTED' });
  });
});
