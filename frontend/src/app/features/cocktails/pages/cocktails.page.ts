import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { CatalogApiService } from '../../catalog/data-access/catalog-api.service';
import { productImagePath } from '../../catalog/domain/product-media';
import { Product } from '../../catalog/models/catalog.models';
import { CocktailsApiService } from '../data-access/cocktails-api.service';
import { Recipe } from '../models/recipe.models';

@Component({
  selector: 'app-cocktails-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './cocktails.page.html',
})
export class CocktailsPage implements OnInit {
  private readonly api = inject(CocktailsApiService);
  private readonly catalog = inject(CatalogApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly recipes = signal<Recipe[]>([]);
  protected readonly products = signal<Record<string, Product>>({});
  protected readonly loading = signal(false);
  protected readonly error = signal('');

  ngOnInit() {
    if (this.isBrowser) this.load();
  }

  protected recipeImage(recipe: Recipe) {
    for (const id of recipe.related_product_ids) {
      const product = this.products()[id];
      if (product) {
        const image = productImagePath(product);
        if (image !== '/logo-isotipo.png') return { src: image, alt: product.nombre };
      }
    }
    return null;
  }

  protected load() {
    this.loading.set(true);
    this.error.set('');
    this.api.recipes().subscribe({
      next: (recipes) => {
        this.recipes.set(recipes);
        const productIds = [...new Set(recipes.flatMap((recipe) => recipe.related_product_ids))];
        if (!productIds.length) { this.loading.set(false); return; }
        forkJoin(productIds.map((id) => this.catalog.product(id).pipe(catchError(() => of(null))))).subscribe((products) => {
          this.products.set(Object.fromEntries(products.filter((product): product is Product => product !== null).map((product) => [product.id, product])));
          this.loading.set(false);
        });
      },
      error: () => { this.error.set('No pudimos cargar las recetas. Inténtalo nuevamente.'); this.loading.set(false); },
    });
  }
}
