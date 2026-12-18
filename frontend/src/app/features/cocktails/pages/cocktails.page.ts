import { isPlatformBrowser } from '@angular/common';
import { Component, DestroyRef, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { CocktailsApiService } from '../data-access/cocktails-api.service';
import { cocktailPhoto, featuredCocktails, isPublicRecipe, matchesCocktailName, normalizeName } from '../domain/cocktail-recipes';
import { Recipe } from '../models/recipe.models';

@Component({
  selector: 'app-cocktails-page',
  imports: [RouterLink],
  templateUrl: './cocktails.page.html',
})
export class CocktailsPage implements OnInit {
  private readonly api = inject(CocktailsApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly recipes = signal<Recipe[]>([]);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly query = signal('');
  private readonly allCards = computed(() => {
    const recipes = this.recipes();
    const featured = featuredCocktails.map(({ id, name, description, ingredients }) => {
      const published = recipes.find((recipe) => matchesCocktailName(recipe.name, name));
      return {
        id,
        name,
        description: published?.description || description,
        ingredients: published?.ingredients ?? ingredients,
      };
    });
    const remaining = recipes.filter((recipe) => !featured.some((cocktail) => matchesCocktailName(recipe.name, cocktail.name)));
    return [...featured, ...remaining].map(({ id, name, description, ingredients }) => ({
      id,
      name,
      description,
      photo: cocktailPhoto(name),
      searchText: normalizeName([name, description, ...ingredients].join(' ')),
    }));
  });
  protected readonly cards = computed(() => {
    const query = normalizeName(this.query());
    if (!query) return this.allCards();
    const terms = query.split(' ');
    return this.allCards().filter(({ searchText }) => terms.every((term) => searchText.includes(term)));
  });

  ngOnInit() {
    if (!this.isBrowser) return;
    this.loading.set(true);
    this.api.recipes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (recipes) => {
        this.recipes.set(recipes.filter(isPublicRecipe));
        this.loading.set(false);
      },
      error: () => {
        this.error.set('No pudimos cargar todas las recetas. Las recetas destacadas siguen disponibles.');
        this.loading.set(false);
      },
    });
  }
}
