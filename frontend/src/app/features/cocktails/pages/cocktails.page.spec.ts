import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { CatalogApiService } from '../../catalog/data-access/catalog-api.service';
import { CocktailsApiService } from '../data-access/cocktails-api.service';
import { CocktailsPage } from './cocktails.page';

describe('CocktailsPage', () => {
  it('starts with a recipe preview and keeps ingredients, steps and catalog links inside the disclosure', async () => {
    await TestBed.configureTestingModule({
      imports: [CocktailsPage],
      providers: [
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: CocktailsApiService, useValue: { recipes: () => of([
          { id: 'sunrise', name: 'Amanecer', description: 'Refrescante con naranja',
            ingredients: ['Jugo de naranja'], preparation: ['Mezcla con hielo'],
            related_product_ids: ['vodka', 'retirado'], active: true },
          { id: 'tropical', name: 'Tropical', ingredients: [], preparation: [],
            related_product_ids: [], active: true },
        ]) } },
        { provide: CatalogApiService, useValue: { product: (id: string) => id === 'vodka'
          ? of({ id, nombre: 'Blue Vodka' })
          : throwError(() => new Error('Producto retirado')) } },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(CocktailsPage);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const [recipe, fallback] = host.querySelectorAll<HTMLDetailsElement>('details');
    const summary = recipe?.querySelector('summary');

    expect(recipe?.open).toBe(false);
    expect(summary?.textContent).toContain('Amanecer');
    expect(summary?.textContent).toContain('Ver receta');
    expect(summary?.textContent).not.toContain('Jugo de naranja');
    expect(summary?.querySelector('img')?.getAttribute('src')).toBe('/img-minorista/vodka-blue.webp');
    expect(fallback?.querySelector('summary')?.textContent).toContain('Tropical');
    expect(fallback?.querySelector('img')).toBeNull();

    (summary as HTMLElement).click();
    expect(recipe.open).toBe(true);
    expect(recipe.textContent).toContain('Jugo de naranja');
    expect(recipe.textContent).toContain('Mezcla con hielo');
    expect(recipe.textContent).toContain('Producto no disponible');
    expect(recipe.querySelector('a')?.getAttribute('href')).toBe('/catalogo/producto/vodka');
  });
});
