import { CommonModule, DOCUMENT, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, effect, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import { CatalogFacade } from '../data-access/catalog.facade';
import { CatalogPricingFacade } from '../data-access/catalog-pricing.facade';
import { Category, Product, Presentation } from '../models/catalog.models';
import { productImagePath } from '../domain/product-media';
import { getAllowedPresentations, presentationLabel } from '../domain/presentation-rules';
import { RevealOnScrollDirective } from '../../../shared/directives/reveal-on-scroll.directive';

@Component({
  selector: 'app-catalog-page',
  imports: [CommonModule, FormsModule, RevealOnScrollDirective],
  templateUrl: './catalog.page.html',
  styleUrl: './catalog.page.css',
})
export class CatalogPage implements OnInit {
  private readonly catalog = inject(CatalogFacade);
  private readonly pricing = inject(CatalogPricingFacade);
  private readonly document = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly auth = inject(AuthService);
  protected readonly categories = this.catalog.categories;
  protected readonly products = this.catalog.products;
  protected readonly loading = this.catalog.loading;
  protected readonly error = this.catalog.error;
  protected readonly hasLoaded = this.catalog.hasLoaded;
  protected query = '';
  protected categoryId = '';
  protected readonly presentationLabel = presentationLabel;
  private readonly quoteSync = effect(() => {
    const products = this.products();
    this.auth.user();
    const presentationIds = products.flatMap((product) =>
      this.allowedPresentations(product).map((presentation) => presentation.id),
    );
    if (presentationIds.length > 0) this.pricing.load(presentationIds);
  });

  ngOnInit() {
    if (this.isBrowser) this.loadCatalog();
  }

  protected loadCatalog() {
    this.catalog.load({
      ...(this.query.trim() && { q: this.query.trim() }),
      ...(this.categoryId && { category_id: this.categoryId }),
      page: 1,
      page_size: 100,
    });
  }

  protected search() {
    this.loadCatalog();
  }

  protected chooseCategory(value: string) {
    this.categoryId = value;
    this.loadCatalog();
  }

  protected allowedPresentations(product: Product): Presentation[] {
    return getAllowedPresentations(product.presentaciones, this.auth.isApprovedBusiness());
  }

  protected productImage(product: Product) {
    return productImagePath(product, this.allowedPresentations(product)[0]);
  }

  protected quoteFor(presentation: Presentation) {
    return this.pricing.quoteFor(presentation.id);
  }

  protected quoteStatus(presentation: Presentation) {
    return this.pricing.statusFor(presentation.id);
  }

  protected get expectedQuoteSegment() {
    return this.isApprovedBusiness ? 'B2B' : 'B2C';
  }

  protected formatPrice(amount: string): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount));
  }

  protected hasDiscount(amount: string): boolean {
    return Number(amount) > 0;
  }

  protected openProduct(id: string, event: MouseEvent): void {
    event.preventDefault();
    if (!this.isBrowser) return;
    const windowRef = this.document.defaultView;
    windowRef?.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    void this.router
      .navigate(['/catalogo/producto', id])
      .then(() => windowRef?.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  }

  protected get isApprovedBusiness() {
    return this.auth.isApprovedBusiness();
  }
}
