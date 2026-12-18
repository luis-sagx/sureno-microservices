import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { CatalogApiService } from '../../catalog/data-access/catalog-api.service';
import { Product } from '../../catalog/models/catalog.models';
import { CocktailsApiService } from '../data-access/cocktails-api.service';
import { cocktailPhoto, featuredCocktails, isPublicRecipe, matchesCocktailName } from '../domain/cocktail-recipes';
import { Recipe } from '../models/recipe.models';

interface CocktailDetail {
  recipe: Omit<Recipe, 'active'>;
  photo?: string;
  video?: string;
  products: Readonly<Record<string, Product | null>>;
}

interface DetailState {
  detail?: CocktailDetail;
  loading?: boolean;
  error?: string;
}

const NOT_FOUND = 'No encontramos esta receta.';

@Component({
  selector: 'app-cocktail-detail-page',
  imports: [RouterLink],
  templateUrl: './cocktail-detail.page.html',
})
export class CocktailDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(CocktailsApiService);
  private readonly catalog = inject(CatalogApiService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly state = signal<DetailState>({ loading: true });

  ngOnInit() {
    this.route.paramMap.pipe(
      switchMap((params) => this.load(params.get('id') ?? '')),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe((state) => this.state.set(state));
  }

  private load(id: string): Observable<DetailState> {
    const featured = featuredCocktails.find((cocktail) => cocktail.id === id);
    const initial: DetailState = featured
      ? { detail: {
        recipe: { ...featured, related_product_ids: [] },
        photo: cocktailPhoto(featured.name),
        video: featured.video,
        products: {},
      } }
      : { loading: true };
    if (!this.isBrowser) return of(initial);

    const request = featured
      ? this.api.recipes().pipe(
        map((recipes) => recipes.find((recipe) => isPublicRecipe(recipe) && matchesCocktailName(recipe.name, featured.name))),
        catchError(() => of(undefined)),
      )
      : this.api.recipe(id);

    return request.pipe(
      switchMap((recipe) => {
        if (!recipe || !isPublicRecipe(recipe)) return of(featured ? initial : { error: NOT_FOUND });
        return this.loadRelatedProducts({
          recipe,
          photo: cocktailPhoto(recipe.name),
          video: featured?.video,
          products: {},
        });
      }),
      startWith(initial),
      catchError((error: unknown) => of({
        error: error instanceof HttpErrorResponse && error.status === 404
          ? NOT_FOUND
          : 'No pudimos cargar la receta. Inténtalo de nuevo más tarde.',
      })),
    );
  }

  private loadRelatedProducts(detail: CocktailDetail): Observable<DetailState> {
    const ids = [...new Set(detail.recipe.related_product_ids)];
    if (!ids.length) return of({ detail });
    return forkJoin(ids.map((id) => this.catalog.product(id).pipe(catchError(() => of(null))))).pipe(
      map((products) => ({
        detail: { ...detail, products: Object.fromEntries(ids.map((id, index) => [id, products[index]])) },
      })),
      startWith({ detail }),
    );
  }
}
