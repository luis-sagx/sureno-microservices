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
          { id: 'sunrise', name: 'Destornillador', description: 'Refrescante con naranja',
            ingredients: ['Jugo de naranja'], preparation: ['Mezcla con hielo'],
            related_product_ids: ['vodka', 'retirado'], active: true },
          { id: 'vodka-recipe', name: 'Blue Citrus', ingredients: [], preparation: [],
            related_product_ids: ['vodka'], active: true },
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
    const cards = Array.from(host.querySelectorAll<HTMLDetailsElement>('details'));
    const cardNamed = (name: string) => cards.find((card) => card.querySelector('h2')?.textContent?.trim() === name);
    const recipe = cardNamed('Destornillador')!;
    const summary = recipe?.querySelector('summary');

    expect(recipe?.open).toBe(false);
    expect(summary?.textContent).toContain('Destornillador');
    expect(summary?.textContent).toContain('Ver receta');
    expect(summary?.textContent).not.toContain('Jugo de naranja');
    const featured = [
      ['Destornillador', 'destornillador', '7468359868882144517?q=sureno%20licoreria&t=1797535625916'],
      ['Cherry', 'cherry', '7465379561966980358'],
      ['Daiquiri', 'daiquiri', '7462404231375375621'],
      ['Cuba Libre', 'cuba-libre', '7462399324262042885'],
    ];
    expect(cards).toHaveLength(6);
    for (const [name, slug, video] of featured) {
      const card = cardNamed(name);
      expect(card?.open).toBe(false);
      expect(card?.querySelector('summary img')?.getAttribute('src')).toBe(`/cocteles/${slug}.webp`);
      expect(card?.querySelector('a[target="_blank"]')?.getAttribute('href'))
        .toBe(`https://www.tiktok.com/@licores_sureno/video/${video}`);
    }
    expect(cardNamed('Blue Citrus')?.querySelector('img')?.getAttribute('src')).toBe('/img-minorista/vodka-blue.webp');
    expect(cardNamed('Tropical')?.querySelector('img')).toBeNull();

    (summary as HTMLElement).click();
    expect(recipe.open).toBe(true);
    expect(recipe.textContent).toContain('Jugo de naranja');
    expect(recipe.textContent).toContain('Mezcla con hielo');
    expect(recipe.textContent).toContain('Producto no disponible');
    expect(recipe.querySelector('a[href="/catalogo/producto/vodka"]')).not.toBeNull();
  });
});
