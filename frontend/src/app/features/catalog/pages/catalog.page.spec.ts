import { Component, WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { AuthService } from '../../../core/auth.service';
import { Category, Product } from '../models/catalog.models';
import { CatalogApiService } from '../data-access/catalog-api.service';
import { CatalogPricingFacade } from '../data-access/catalog-pricing.facade';
import { PriceQuote } from '../models/pricing.models';
import { CatalogPage } from './catalog.page';

@Component({ template: '' })
class ProductDetailRouteStub {}

const category: Category = {
  id: 'category-uuid',
  nombre: 'Licores',
  descripcion: null,
  activo: true,
};

const imageByName: Record<string, string> = {
  'Aguardiente Diamante': 'aguardiente-diamante',
  'Blue Vodka': 'vodka-blue',
  'Media Caña Sureña': 'cana-surena-media',
  'Caña Sureña': 'cana-surena',
  'Cocktail Sabor a Durazno': 'coctel-durazno',
  'Cocktail Sabor a Maracuyá': 'coctel-maracuya',
  'Licor de Cannabis': 'cannabis',
  'Media Ron Oro': 'licor-oro-media',
  'Ron Oro': 'licor-oro',
  'Vodka Seco Glacial': 'vodka-glacial',
  'Whisky Red Diez': 'wisky-red-diez',
};

function makeProduct(name: string, index: number): Product {
  return {
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    category_id: category.id,
    categoria: category,
    nombre: name,
    descripcion: `${name} de Sureño`,
    volumen_ml: 750,
    disponible: true,
    activo: true,
    presentaciones: [
      { id: `unit-${index}`, tipo: 'UNIDAD', unidades_por_presentacion: 1, activo: true },
      { id: `case-${index}`, tipo: 'CAJA', unidades_por_presentacion: 12, activo: true },
    ],
  };
}

describe('CatalogPage', () => {
  let products: Product[];
  let approvedBusiness: ReturnType<typeof vi.fn>;
  let quotes: WritableSignal<Record<string, PriceQuote>>;
  let statuses: WritableSignal<Record<string, { loading: boolean; error: string }>>;
  let pricing: { load: ReturnType<typeof vi.fn>; quoteFor: ReturnType<typeof vi.fn>; statusFor: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    products = Object.keys(imageByName).map(makeProduct);
    approvedBusiness = vi.fn(() => false);
    quotes = signal({});
    statuses = signal({});
    pricing = {
      load: vi.fn(),
      quoteFor: vi.fn((id: string) => quotes()[id]),
      statusFor: vi.fn((id: string) => statuses()[id] ?? { loading: false, error: '' }),
    };
    await TestBed.configureTestingModule({
      imports: [CatalogPage],
      providers: [
        provideRouter([{ path: 'catalogo/producto/:id', component: ProductDetailRouteStub }]),
        {
          provide: CatalogApiService,
          useValue: {
            categories: () => of([category]),
            products: () => of({ items: products, total: products.length, page: 1, page_size: 100 }),
          },
        },
        {
          provide: AuthService,
          useValue: { isApprovedBusiness: approvedBusiness, user: signal(null) },
        },
        { provide: CatalogPricingFacade, useValue: pricing },
      ],
    }).compileComponents();
  });

  afterEach(() => vi.restoreAllMocks());

  it('places the catalog title, labeled filters and results in one section', () => {
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const page: HTMLElement = fixture.nativeElement;
    const heading = page.querySelector('h1');
    const catalog = heading?.closest('section');
    const categoryLabel = catalog?.querySelector<HTMLLabelElement>('label[for="category-filter"]');

    expect(heading?.textContent?.trim()).toBe('Catálogo');
    expect(page.textContent).not.toContain('La colección');
    expect(catalog?.querySelector('#catalog-search')?.id).toBe('catalog-search');
    expect(categoryLabel?.textContent?.trim()).toBe('Categoría');
    expect(categoryLabel?.control?.id).toBe('category-filter');
    expect(catalog?.querySelector('.result-count')?.textContent?.trim()).toBe('11 productos');
  });

  it('maps each of the eleven reference products to its local image asset', () => {
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const images = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLImageElement>('.product-card img')];

    expect(images).toHaveLength(11);
    for (const image of images) {
      const productName = image.alt;
      const src = `/img-minorista/${imageByName[productName]}.webp`;
      expect(image.getAttribute('src')).toBe(src);
    }
  });

  it('keeps the product volume aligned beside its name and gives the image breathing room', () => {
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const card = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.product-card')!;
    const volume = card.querySelector<HTMLElement>('.product-heading .product-volume')!;
    const prices = card.querySelector<HTMLElement>('.product-prices')!;

    expect(volume.textContent?.trim()).toBe('750 ml');
    expect(volume.classList.contains('product-volume-badge')).toBe(true);
    expect(prices.classList.contains('product-prices-no-divider')).toBe(true);
    expect(card.querySelector('.product-image-wrap img')?.classList.contains('p-5')).toBe(true);
  });

  it('links every product card to its UUID detail route', () => {
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const firstProduct = products[0];
    const link = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      `.product-card a[href="/catalogo/producto/${firstProduct.id}"]`,
    );

    expect(link?.textContent).toContain('Ver detalles');
  });

  it('loads the first twelve thumbnails eagerly and defers later cards', () => {
    products = [
      ...products,
      makeProduct('Producto adicional doce', 11),
      makeProduct('Producto adicional trece', 12),
    ];
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const loadingModes = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLImageElement>('.product-card img')]
      .map((image) => image.getAttribute('loading'));

    expect(loadingModes.slice(0, 12).every((mode) => mode === 'eager')).toBe(true);
    expect(loadingModes[12]).toBe('lazy');
  });

  it('resets the viewport to the top when opening a product detail', async () => {
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.detail-link')!.click();
    await fixture.whenStable();

    expect(scrollTo).toHaveBeenCalledWith({ top: 0, left: 0, behavior: 'instant' });
  });

  it('limits approved business accounts to full-case presentations', () => {
    approvedBusiness.mockReturnValue(true);
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const card = (fixture.nativeElement as HTMLElement).querySelector('.product-card')!;
    const labels = [...card.querySelectorAll('dt')].map((label) => label.textContent?.trim());

    expect(labels).toEqual(['Caja de 12']);
    expect(card.querySelector('select')).toBeNull();
    expect(pricing.load).toHaveBeenLastCalledWith(products.map((product) => product.presentaciones[1].id));
    const images = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLImageElement>('.product-card img')];
    expect(images[0].getAttribute('src')).toBe('/img-mayoreo/caja-aguardiente-diamante.webp');
  });

  it('shows availability and unconfigured pricing without an active purchase action', () => {
    products = [
      { ...makeProduct('Caña Sureña', 0), disponible: false },
    ];
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const card = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.product-card')!;

    expect(card.querySelector('.product-availability')).toBeNull();
    expect(card.textContent).toContain('No configurado');
    expect(card.querySelector('button, input[type="submit"]')).toBeNull();
  });

  it('shows unit and case quotes together in that order, even when cases arrive first', () => {
    products[0].presentaciones.reverse();
    quotes.update((current) => ({ ...current, 'unit-0': {
      presentation_id: 'unit-0', presentation_type: 'UNIDAD', segmento: 'B2C', base_amount: '5.00',
      promotion_id: null, promotion_name: null, discount_amount: '0.00', final_amount: '5.00', configured: true, currency: 'USD',
    } }));
    quotes.update((current) => ({ ...current, 'case-0': {
      presentation_id: 'case-0', presentation_type: 'CAJA', segmento: 'B2C', base_amount: '50.00',
      promotion_id: 'promo-1', promotion_name: 'Oferta caja', discount_amount: '5.00', final_amount: '45.00', configured: true, currency: 'USD',
    } }));
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const card = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.product-card')!;
    const rows = [...card.querySelectorAll('dl > div')];
    expect(rows.map((row) => row.querySelector('dt')?.textContent?.trim())).toEqual(['Unidad', 'Caja de 12']);
    expect(rows[0].textContent).toContain('$5.00');
    expect(rows[1].textContent).toContain('$45.00');
    expect(rows[1].textContent).toContain('Oferta caja');
    expect(card.querySelector('select')).toBeNull();
    expect(pricing.load).toHaveBeenLastCalledWith(expect.arrayContaining(['unit-0', 'case-0']));
  });

  it('shows a quote error on its own row while keeping the other price available', () => {
    quotes.set({ 'case-0': {
      presentation_id: 'case-0', presentation_type: 'CAJA', segmento: 'B2C', base_amount: '50.00',
      promotion_id: null, promotion_name: null, discount_amount: '0.00', final_amount: '50.00', configured: true, currency: 'USD',
    } });
    statuses.update((current) => ({ ...current, 'unit-0': { loading: true, error: '' } }));
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const card = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.product-card')!;
    expect(card.textContent).toContain('Consultando precio');

    statuses.update((current) => ({ ...current, 'unit-0': { loading: false, error: 'No pudimos consultar el precio. Intenta nuevamente.' } }));
    fixture.detectChanges();
    const [unit, casePack] = [...card.querySelectorAll('dl > div')];
    expect(unit.textContent).toContain('Precio no disponible');
    expect(casePack.textContent).toContain('$50.00');
    expect(card.querySelector('.detail-link')).toBeTruthy();
  });

  it('keeps a B2C case explicitly unconfigured when MS04 has no public case tariff', () => {
    quotes.update((current) => ({ ...current, 'case-0': {
      presentation_id: 'case-0', presentation_type: 'CAJA', segmento: 'B2C', base_amount: null,
      promotion_id: null, promotion_name: null, discount_amount: '0.00', final_amount: null, configured: false, currency: 'USD',
    } }));
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const card = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.product-card')!;
    const caseRow = card.querySelectorAll('dl > div')[1];
    expect(caseRow.textContent).toContain('No configurado');
    expect(caseRow.textContent).not.toContain('$0.00');
  });

  it('keeps cards concise and omits internal service readiness copy', () => {
    products = [{ ...makeProduct('Caña Sureña', 0), grado_alcohol: 30 }];
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const card = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.product-card')!;

    expect(card.querySelector('.product-description')).toBeNull();
    expect(card.textContent).not.toContain('Los precios y pedidos estarán disponibles cuando MS04 y MS03 estén habilitados.');
    expect(card.querySelector('.product-availability')).toBeNull();
    expect(card.textContent).not.toContain('30% alcohol');
    expect(card.textContent).toContain('No configurado');
  });

  it('applies the shared scroll-reveal behavior to each product card', () => {
    const fixture = TestBed.createComponent(CatalogPage);
    fixture.detectChanges();
    const cards = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.product-card')];

    expect(cards).toHaveLength(11);
    expect(cards.every((card) => card.hasAttribute('appscrollreveal'))).toBe(true);
  });
});
