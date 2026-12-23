import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { CreateProductInput } from '../models/catalog.models';
import { CatalogApiService } from './catalog-api.service';

describe('CatalogApiService admin product creation', () => {
  let api: CatalogApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    api = TestBed.inject(CatalogApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('posts the administrator product input to the catalog API with the session cookie', () => {
    const input: CreateProductInput = {
      category_id: '73e7ae89-e7db-4a63-9bd3-e6b912eea13f',
      nombre: 'Aguardiente de prueba',
      descripcion: null,
      imagen_url: 'https://images.example.test/producto.webp',
      volumen_ml: 750,
      grado_alcohol: 40,
      disponible: true,
      activo: true,
      presentaciones: [{ tipo: 'UNIDAD', unidades_por_presentacion: 1, activo: true }],
    };

    api.createProduct(input).subscribe();

    const request = http.expectOne('/api/catalog/products');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(input);
    expect(request.request.withCredentials).toBe(true);
    request.flush({ id: 'product-1', ...input });
  });
});
