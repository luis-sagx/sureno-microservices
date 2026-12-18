import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { CocktailsApiService } from '../data-access/cocktails-api.service';
import { CocktailsPage } from './cocktails.page';

describe('CocktailsPage', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CocktailsPage],
      providers: [
        provideRouter([]),
        { provide: PLATFORM_ID, useValue: 'browser' },
        { provide: CocktailsApiService, useValue: { recipes: () => of([
          { id: 'sunrise', name: 'Destornillador', description: 'Refrescante con naranja',
            ingredients: ['Jugo de naranja'], preparation: ['Mezcla con hielo'],
            related_product_ids: [], active: true },
          { id: 'vodka-recipe', name: 'Blue Citrus', ingredients: [], preparation: [],
            related_product_ids: [], active: true },
          { id: 'ron', name: 'Ron Oro con cítricos', ingredients: [], preparation: [],
            related_product_ids: [], active: true },
          { id: 'cana', name: 'Caña Sour Sureño', ingredients: [], preparation: [],
            related_product_ids: [], active: true },
          { id: 'tropical', name: 'Tropical', description: 'Refrescante para el verano',
            ingredients: ['Hierbabuena'], preparation: [],
            related_product_ids: [], active: true },
        ]) } },
      ],
    }).compileComponents();
  });

  it('links each visible cocktail to its own recipe page and keeps the preparation off the cards', () => {
    const fixture = TestBed.createComponent(CocktailsPage);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const cards = Array.from(host.querySelectorAll('a[href^="/cocteles/receta/"]'));
    const cardNamed = (name: string) => cards.find((card) => card.querySelector('h2')?.textContent?.trim() === name);

    expect(cards).toHaveLength(7);
    for (const [name, slug] of [
      ['Destornillador', 'destornillador'],
      ['Cherry', 'cherry'],
      ['Daiquiri', 'daiquiri'],
      ['Cuba Libre', 'cuba-libre'],
    ]) {
      const card = cardNamed(name);
      expect(card?.getAttribute('href')).toBe(`/cocteles/receta/${slug}`);
      expect(card?.querySelector('img')?.getAttribute('src')).toBe(`/cocteles/${slug}.webp`);
      expect(card?.textContent).toContain('Ver preparación');
    }
    expect(cardNamed('Blue Citrus')?.getAttribute('href')).toBe('/cocteles/receta/vodka-recipe');
    expect(cardNamed('Ron Oro con cítricos')?.getAttribute('href')).toBe('/cocteles/receta/ron');
    expect(
      ['Blue Citrus', 'Ron Oro con cítricos'].map((name) => cardNamed(name)?.querySelector('img')?.getAttribute('src')),
    ).toEqual(['/cocteles/blue-citrus.webp', '/cocteles/oro-citrico.webp']);
    expect(cardNamed('Tropical')?.getAttribute('href')).toBe('/cocteles/receta/tropical');
    expect(host.querySelector('details')).toBeNull();
    expect(host.textContent).not.toContain('Mezcla con hielo');
    expect(host.textContent).not.toContain('Caña Sour Sureño');
  });

  it('searches featured and published recipes by name, description, and ingredients', () => {
    const fixture = TestBed.createComponent(CocktailsPage);
    fixture.detectChanges();
    const host: HTMLElement = fixture.nativeElement;
    const search = host.querySelector<HTMLInputElement>('input[type="search"]');
    expect(search).not.toBeNull();

    const matches = (query: string) => {
      search!.value = query;
      search!.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
      return Array.from(host.querySelectorAll('a[href^="/cocteles/receta/"] h2'), (title) => title.textContent?.trim());
    };

    expect(matches('  CITRICOS ')).toEqual(['Ron Oro con cítricos']);
    expect(matches('VERANO')).toEqual(['Tropical']);
    expect(matches('hierbabuena')).toEqual(['Tropical']);
    expect(matches('almibar')).toEqual(['Daiquiri']);
    expect(matches('sin coincidencias')).toEqual([]);
    expect(host.querySelector('[role="status"]')?.textContent).toContain('No encontramos cócteles');

    host.querySelector<HTMLButtonElement>('button[aria-label="Limpiar búsqueda"]')?.click();
    fixture.detectChanges();
    expect(search?.value).toBe('');
    expect(host.querySelectorAll('a[href^="/cocteles/receta/"]')).toHaveLength(7);
  });
});
