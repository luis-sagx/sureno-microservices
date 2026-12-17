import { Component, PLATFORM_ID } from '@angular/core';
import { ViewportScroller } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth.service';
import { CatalogApiService } from '../../catalog/data-access/catalog-api.service';
import { OrdersApiService } from '../../orders/data-access/orders-api.service';
import { RecommendationsApiService } from '../data-access/recommendations-api.service';
import { RecommendationResult } from '../models/recommendation.models';
import { RecommendationsPage } from './recommendations.page';

@Component({ standalone: true, template: '' })
class ProductDetailStub {}

const result: RecommendationResult = {
  event: 'reunion',
  budget: '50.00',
  total: '37.00',
  remaining_budget: '13.00',
  target_bottles: 6,
  total_bottles: 6,
  message: null,
  best_order: { title: 'El mejor pedido para tu reunión', reason: 'Respeta tu presupuesto y tu categoría preferida.' },
  items: [{
    product_id: '5aaeb63c-9662-4195-aa2a-2dcce3ba6f84',
    name: 'Pisco Sureño',
    category_id: '66f1f0c1-f4b5-4750-b177-23b0228d6a77',
    presentation_id: '2b5cad08-9b42-4f79-ad29-52a6c970e3d2',
    presentation_type: 'CAJA',
    amount: '18.50',
    reason: 'Producto relacionado con reunión dentro de tu presupuesto.',
    quantity: 2,
    units_per_presentation: 3,
    line_total: '37.00',
  }],
};

describe('RecommendationsPage', () => {
  const api = {
    events: vi.fn(() => of([{ event: 'reunion', label: 'Reunión' }])),
    recommend: vi.fn(() => of(result)),
  };
  const orders = { addCartItem: vi.fn(() => of({})) };
  const category = { id: '66f1f0c1-f4b5-4750-b177-23b0228d6a77', nombre: 'Pisco', activo: true };

  async function render(user: unknown = { userId: 'customer-1' }) {
    await TestBed.configureTestingModule({
      imports: [RecommendationsPage],
      providers: [
        provideRouter([{ path: 'catalogo/producto/:id', component: ProductDetailStub }]),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: AuthService, useValue: { user: () => user, isApprovedBusiness: () => false } },
        { provide: CatalogApiService, useValue: { categories: () => of([category]) } },
        { provide: RecommendationsApiService, useValue: api },
        { provide: OrdersApiService, useValue: orders },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(RecommendationsPage);
    fixture.detectChanges();
    (fixture.componentInstance as unknown as { search: () => void }).search();
    fixture.detectChanges();
    return fixture;
  }

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('offers the recommended product detail and adds its presentation to the cart', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    const detailLink = element.querySelector<HTMLAnchorElement>('a.recommendation-detail');
    const addButton = element.querySelector<HTMLButtonElement>('button.recommendation-add');

    expect(detailLink?.getAttribute('href')).toBe(`/catalogo/producto/${result.items[0].product_id}`);
    expect(addButton?.textContent).toContain('Agregar al carrito');

    addButton?.click();
    fixture.detectChanges();

    expect(orders.addCartItem).toHaveBeenCalledWith({
      product_id: result.items[0].product_id,
      presentation_id: result.items[0].presentation_id,
      quantity: 2,
    });
    expect(element.textContent).toContain('2 cajas');
    expect(element.textContent).toContain('6 botellas');
    expect(element.textContent).toContain('$37.00');
  });

  it('sends selected preferences and features the recommended order with its rationale', async () => {
    const fixture = await render();
    await fixture.whenStable();
    const element: HTMLElement = fixture.nativeElement;
    const categorySelect = element.querySelector<HTMLSelectElement>('#preferred-category')!;
    const presentationSelect = element.querySelector<HTMLSelectElement>('#preferred-presentation')!;
    categorySelect.value = category.id;
    categorySelect.dispatchEvent(new Event('change'));
    presentationSelect.value = 'UNIDAD';
    presentationSelect.dispatchEvent(new Event('change'));
    const target = element.querySelector<HTMLInputElement>('#target-bottles');
    expect(target).toBeTruthy();
    target!.value = '6';
    target!.dispatchEvent(new Event('input'));
    const saving = element.querySelector<HTMLInputElement>('input[name="strategy"][value="ahorro"]');
    expect(saving).toBeTruthy();
    saving!.click();
    element.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();

    expect(api.recommend).toHaveBeenLastCalledWith('reunion', 50, {
      preferred_category_id: category.id, presentation_type: 'UNIDAD', target_bottles: 6, strategy: 'ahorro',
    });
    expect(element.textContent).toContain('El mejor pedido para tu reunión');
    expect(element.textContent).toContain('Respeta tu presupuesto y tu categoría preferida.');
    expect(element.textContent).toContain('Total sugerido');
    expect(element.querySelector('button.recommendation-add')).toBeTruthy();
  });

  it('uses one presentation when an older result omits quantities', async () => {
    api.recommend.mockReturnValueOnce(of({
      ...result,
      total_bottles: undefined,
      items: [{ ...result.items[0], quantity: undefined, units_per_presentation: undefined, line_total: undefined }],
    }));
    const fixture = await render();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.recommendation-add')?.click();

    expect(orders.addCartItem).toHaveBeenCalledWith({
      product_id: result.items[0].product_id,
      presentation_id: result.items[0].presentation_id,
      quantity: 1,
    });
  });

  it('returns the viewport to the top when opening a recommended product detail', async () => {
    const fixture = await render();
    const scroller = TestBed.inject(ViewportScroller);
    const scrollToPosition = vi.spyOn(scroller, 'scrollToPosition').mockImplementation(() => undefined);
    const detailLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'a.recommendation-detail',
    );

    detailLink?.click();

    expect(scrollToPosition).toHaveBeenCalledWith([0, 0]);
  });

  it('uses a custom chevron for the event selector instead of the browser arrow', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    const selector = element.querySelector<HTMLSelectElement>('#event-type');

    expect(selector?.classList.contains('appearance-none')).toBe(true);
    expect(selector?.parentElement?.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
  });

  it('sends unauthenticated customers to login instead of attempting to add the item', async () => {
    const fixture = await render(null);
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    const element = fixture.nativeElement as HTMLElement;

    element.querySelector<HTMLButtonElement>('button.recommendation-add')?.click();
    await fixture.whenStable();

    expect(orders.addCartItem).not.toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('/login');
  });
});
