import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RecommendationsApiService } from './recommendations-api.service';

describe('RecommendationsApiService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests budget and event recommendations through the same-origin API', () => {
    const api = TestBed.inject(RecommendationsApiService);
    let result: unknown;
    api.recommend('reunion', 40).subscribe((value) => result = value);

    const request = http.expectOne('/api/recommendations?event=reunion&budget=40.00');
    expect(request.request.method).toBe('GET');
    request.flush({ event: 'reunion', items: [], total: '0.00', remaining_budget: '40.00', message: 'Sin resultados' });
    expect(result).toEqual(expect.objectContaining({ event: 'reunion', total: '0.00' }));
  });

  it('includes selected preferences in the public recommendation request', () => {
    const api = TestBed.inject(RecommendationsApiService);
    api.recommend('reunion', 40, {
      preferred_category_id: 'category-id', presentation_type: 'CAJA', target_bottles: 6, strategy: 'ahorro',
    }).subscribe();

    const request = http.expectOne(({ url, params }) => url === '/api/recommendations'
      && params.get('event') === 'reunion'
      && params.get('budget') === '40.00'
      && params.get('preferred_category_id') === 'category-id'
      && params.get('presentation_type') === 'CAJA'
      && params.get('target_bottles') === '6'
      && params.get('strategy') === 'ahorro');
    request.flush({ event: 'reunion', items: [], best_order: null });
  });
});
