import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { RenderMode } from '@angular/ssr';
import { of, throwError } from 'rxjs';
import { routes } from '../../../app.routes';
import { serverRoutes } from '../../../app.routes.server';
import { CatalogApiService } from '../../catalog/data-access/catalog-api.service';
import { CocktailsApiService } from '../data-access/cocktails-api.service';

describe('Cocktail detail route', () => {
  const publishedRecipe = {
    id: 'sunrise', name: 'Destornillador', ingredients: ['Jugo de naranja recién exprimido'],
    preparation: ['Sirve con hielo'], related_product_ids: ['vodka', 'retirado'], active: true,
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: CocktailsApiService, useValue: {
          recipes: () => of([publishedRecipe]),
          recipe: (id: string) => id === 'cana'
            ? of({ ...publishedRecipe, id, name: 'Caña Sour Sureño' })
            : of({ ...publishedRecipe, id, name: 'Blue Citrus', ingredients: ['Blue Vodka'] }),
        } },
        { provide: CatalogApiService, useValue: {
          product: (id: string) => id === 'vodka'
            ? of({ id, nombre: 'Blue Vodka' })
            : throwError(() => new Error('Producto retirado')),
        } },
      ],
    });
  });

  it('renders recipe pages when their URL is opened directly', () => {
    expect(serverRoutes.find((route) => route.path === 'cocteles/receta/:id')?.renderMode).toBe(RenderMode.Server);
  });

  it('shows published recipe content with its photo, TikTok link and related catalog products', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cocteles/receta/destornillador');

    const page = harness.routeNativeElement!;
    expect(page.querySelector('h1')?.textContent?.trim()).toBe('Destornillador');
    expect(page.querySelector('img')?.getAttribute('src')).toBe('/cocteles/destornillador.webp');
    expect(page.querySelector('ul')?.textContent).toContain('Jugo de naranja recién exprimido');
    expect(page.querySelector('ol')?.textContent).toContain('Sirve con hielo');
    expect(page.querySelector('a[target="_blank"]')?.getAttribute('href'))
      .toBe('https://www.tiktok.com/@licores_sureno/video/7468359868882144517?q=sureno%20licoreria&t=1797535625916');
    expect(page.querySelector('a[href="/catalogo/producto/vodka"]')?.textContent).toContain('Blue Vodka');
    expect(page.textContent).toContain('Producto no disponible');
    expect(page.querySelector('a[href="/cocteles"]')).not.toBeNull();
  });

  it('shows an original recipe when none is published and updates the page when the recipe route changes', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/cocteles/receta/daiquiri');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Daiquiri');
    expect(harness.routeNativeElement?.querySelector('ul')?.textContent).toContain('ron blanco');
    expect(harness.routeNativeElement?.querySelectorAll('ol li').length).toBeGreaterThan(1);

    await harness.navigateByUrl('/cocteles/receta/blue');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim()).toBe('Blue Citrus');
    expect(harness.routeNativeElement?.querySelector('img')?.getAttribute('src')).toBe('/cocteles/blue-citrus.webp');
    expect(harness.routeNativeElement?.querySelector('a[target="_blank"]')).toBeNull();

    await harness.navigateByUrl('/cocteles/receta/cana');
    expect(harness.routeNativeElement?.querySelector('[role="alert"]')?.textContent)
      .toContain('No encontramos esta receta');
    expect(harness.routeNativeElement?.textContent).not.toContain('Caña Sour Sureño');
  });

  it.each(['destornillador', 'cherry', 'daiquiri', 'cuba-libre'])(
    'renders detailed preparation steps for the original %s recipe', async (id) => {
      TestBed.overrideProvider(CocktailsApiService, { useValue: { recipes: () => of([]) } });
      const harness = await RouterTestingHarness.create();
      await harness.navigateByUrl(`/cocteles/receta/${id}`);

      const steps = harness.routeNativeElement?.querySelectorAll('ol li');
      expect(steps?.length).toBeGreaterThanOrEqual(5);
    },
  );
});
