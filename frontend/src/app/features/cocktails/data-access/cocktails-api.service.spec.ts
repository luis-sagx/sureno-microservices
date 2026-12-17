import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { CocktailsApiService } from './cocktails-api.service';

describe('CocktailsApiService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads public recipes related to a catalog product', () => {
    let result: unknown;
    TestBed.inject(CocktailsApiService).recipes('product-id').subscribe((value) => result = value);
    const request = http.expectOne('/api/cocktails?product_id=product-id');
    expect(request.request.method).toBe('GET');
    request.flush([{ id: 'recipe-id', name: 'Mojito' }]);
    expect(result).toEqual([expect.objectContaining({ id: 'recipe-id', name: 'Mojito' })]);
  });
});
