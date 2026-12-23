import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../../core/auth.service';
import { AuthUser } from '../../../core/session.models';
import { CatalogApiService } from '../data-access/catalog-api.service';
import { Category, Product } from '../models/catalog.models';
import { AdminProductsPage } from './admin-products.page';

const category: Category = {
  id: '73e7ae89-e7db-4a63-9bd3-e6b912eea13f',
  nombre: 'Aguardientes',
  descripcion: null,
  activo: true,
};

const product: Product = {
  id: '53191ac1-e630-4f3f-9f91-e47aec768319',
  category_id: category.id,
  categoria: category,
  nombre: 'Aguardiente de prueba',
  descripcion: 'Edición local',
  volumen_ml: 750,
  grado_alcohol: 40,
  disponible: true,
  activo: true,
  presentaciones: [
    { id: 'unit-1', tipo: 'UNIDAD', unidades_por_presentacion: 1, activo: true },
    { id: 'case-1', tipo: 'CAJA', unidades_por_presentacion: 12, activo: true },
  ],
};

describe('AdminProductsPage', () => {
  const user = signal<AuthUser | null>({ userId: 'admin-1', username: 'admin', roles: ['ADMIN'] });
  const restoring = signal(false);
  const createProduct = vi.fn();
  const categories = vi.fn();

  beforeEach(async () => {
    user.set({ userId: 'admin-1', username: 'admin', roles: ['ADMIN'] });
    restoring.set(false);
    createProduct.mockReset().mockReturnValue(of(product));
    categories.mockReset().mockReturnValue(of([category]));

    await TestBed.configureTestingModule({
      imports: [AdminProductsPage],
      providers: [
        provideRouter([]),
        {
          provide: AuthService,
          useValue: { user: user.asReadonly(), restoring: restoring.asReadonly(), restoreSession: vi.fn() },
        },
        { provide: CatalogApiService, useValue: { categories, createProduct } },
      ],
    }).compileComponents();
  });

  it('creates a product with the selected category and active presentations', async () => {
    const fixture = TestBed.createComponent(AdminProductsPage);
    fixture.detectChanges();
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    const categorySelect = element.querySelector<HTMLSelectElement>('select[name="category_id"]')!;
    categorySelect.value = category.id;
    categorySelect.dispatchEvent(new Event('change'));
    const name = element.querySelector<HTMLInputElement>('input[name="nombre"]')!;
    name.value = 'Aguardiente de prueba';
    name.dispatchEvent(new Event('input'));
    const description = element.querySelector<HTMLTextAreaElement>('textarea[name="descripcion"]')!;
    description.value = 'Edición local';
    description.dispatchEvent(new Event('input'));
    const volume = element.querySelector<HTMLInputElement>('input[name="volumen_ml"]')!;
    volume.value = '750';
    volume.dispatchEvent(new Event('input'));
    const alcohol = element.querySelector<HTMLInputElement>('input[name="grado_alcohol"]')!;
    alcohol.value = '40';
    alcohol.dispatchEvent(new Event('input'));
    const imageUrl = element.querySelector<HTMLInputElement>('input[name="imagen_url"]')!;
    imageUrl.value = 'https://images.example.test/ron-sureno.webp';
    imageUrl.dispatchEvent(new Event('input'));
    const casePresentation = element.querySelector<HTMLInputElement>('input[name="include_case"]')!;
    casePresentation.checked = true;
    casePresentation.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    element.querySelector<HTMLFormElement>('form')!.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    fixture.detectChanges();

    expect(createProduct).toHaveBeenCalledWith({
      category_id: category.id,
      nombre: 'Aguardiente de prueba',
      imagen_url: 'https://images.example.test/ron-sureno.webp',
      descripcion: 'Edición local',
      volumen_ml: 750,
      grado_alcohol: 40,
      disponible: true,
      activo: true,
      presentaciones: [
        { tipo: 'UNIDAD', unidades_por_presentacion: 1, activo: true },
        { tipo: 'CAJA', unidades_por_presentacion: 12, activo: true },
      ],
    });
    expect(element.querySelector('[role="status"]')?.textContent).toContain('Producto creado');
  });

  it('previews the selected product image in the creation form', async () => {
    const fixture = TestBed.createComponent(AdminProductsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    const imageUrl = element.querySelector<HTMLInputElement>('input[name="imagen_url"]')!;
    imageUrl.value = 'https://images.example.test/ron-sureno.webp';
    imageUrl.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(element.querySelector<HTMLImageElement>('[data-product-image-preview]')?.src).toBe(
      'https://images.example.test/ron-sureno.webp',
    );
  });

  it('does not expose the product form to users without the ADMIN role', async () => {
    user.set({ userId: 'customer-1', username: 'cliente', roles: ['CUSTOMER'] });
    const fixture = TestBed.createComponent(AdminProductsPage);
    fixture.detectChanges();
    await fixture.whenStable();

    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('form')).toBeNull();
    expect(element.textContent).toContain('requiere una cuenta administradora');
    expect(createProduct).not.toHaveBeenCalled();
  });
});
