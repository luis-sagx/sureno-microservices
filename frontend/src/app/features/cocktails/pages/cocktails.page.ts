import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { CatalogApiService } from '../../catalog/data-access/catalog-api.service';
import { productImagePath } from '../../catalog/domain/product-media';
import { Product } from '../../catalog/models/catalog.models';
import { CocktailsApiService } from '../data-access/cocktails-api.service';
import { Recipe } from '../models/recipe.models';

const FEATURED_COCKTAILS = [
  { slug: 'destornillador', name: 'Destornillador', video: '7468359868882144517?q=sureno%20licoreria&t=1797535625916' },
  { slug: 'cherry', name: 'Cherry', video: '7465379561966980358' },
  { slug: 'daiquiri', name: 'Daiquiri', video: '7462404231375375621' },
  { slug: 'cuba-libre', name: 'Cuba Libre', video: '7462399324262042885' },
];

function normalizeName(name: string): string {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

interface CocktailCard {
  key: string;
  name: string;
  recipe?: Recipe;
  photo?: string;
  video?: string;
}

@Component({
  selector: 'app-cocktails-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './cocktails.page.html',
})
export class CocktailsPage implements OnInit {
  private readonly api = inject(CocktailsApiService);
  private readonly catalog = inject(CatalogApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly recipes = signal<Recipe[]>([]);
  protected readonly products = signal<Record<string, Product>>({});
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly cards = computed(() => {
    const recipes = this.recipes();
    const matchedIds = new Set<string>();
    const cards: CocktailCard[] = FEATURED_COCKTAILS.map(({ slug, name, video }) => {
      const recipe = recipes.find((item) => normalizeName(item.name) === normalizeName(name));
      if (recipe) matchedIds.add(recipe.id);
      return {
        key: `featured-${slug}`,
        name,
        recipe,
        photo: `/cocteles/${slug}.webp`,
        video: `https://www.tiktok.com/@licores_sureno/video/${video}`,
      };
    });
    return cards.concat(recipes.filter((recipe) => !matchedIds.has(recipe.id)).map((recipe) => ({
      key: `recipe-${recipe.id}`,
      name: recipe.name,
      recipe,
    })));
  });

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
      error: () => { this.error.set('No pudimos cargar las recetas del catálogo. Los videos siguen disponibles.'); this.loading.set(false); },
    });
  }
}
