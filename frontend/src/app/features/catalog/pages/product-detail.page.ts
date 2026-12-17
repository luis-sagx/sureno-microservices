import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import { CatalogApiService } from '../data-access/catalog-api.service';
import { CatalogPricingFacade } from '../data-access/catalog-pricing.facade';
import { Presentation, Product } from '../models/catalog.models';
import { productImagePath } from '../domain/product-media';
import { getAllowedPresentations, selectPresentation } from '../domain/presentation-rules';
import { RevealOnScrollDirective } from '../../../shared/directives/reveal-on-scroll.directive';
import { OrdersApiService } from '../../orders/data-access/orders-api.service';

const UUID_PATTERN = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;

@Component({
  selector: 'app-product-detail-page',
  imports: [CommonModule, RouterLink, RevealOnScrollDirective],
  templateUrl: './product-detail.page.html',
  styleUrl: './product-detail.page.css',
})
export class ProductDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(CatalogApiService);
  private readonly pricing = inject(CatalogPricingFacade);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly auth = inject(AuthService);
  private readonly orders = inject(OrdersApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly product = signal<Product | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly cartNotice = signal('');
  protected readonly addingToCart = signal(false);
  protected readonly quantity = signal(1);
  protected readonly selectedType = signal<Presentation['tipo']>('UNIDAD');
  protected readonly allowedPresentations = computed(() => {
    return getAllowedPresentations(this.product()?.presentaciones ?? [], this.auth.isApprovedBusiness());
  });
  protected readonly selectedPresentation = computed(() =>
    selectPresentation(this.allowedPresentations(), this.selectedType(), 'UNIDAD'),
  );
  protected readonly productImage = computed(() => {
    const product = this.product();
    return product ? productImagePath(product, this.selectedPresentation()) : '';
  });
  protected readonly isApprovedBusiness = () => this.auth.isApprovedBusiness();
  private readonly quoteSync = effect(() => {
    const presentation = this.selectedPresentation();
    if (presentation) this.pricing.load([presentation.id]);
  });

  ngOnInit(): void {
    if (!this.isBrowser) return;
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.loadProduct(params.get('id') ?? '');
    });
  }

  protected selectPresentation(value: string): void {
    if (
      (value === 'UNIDAD' || value === 'CAJA') &&
      this.allowedPresentations().some((presentation) => presentation.tipo === value)
    ) {
      this.selectedType.set(value);
    }
  }

  protected quoteForSelectedPresentation() {
    const quote = this.pricing.quoteFor(this.selectedPresentation()?.id);
    if (!quote) return undefined;
    const expectedSegment = this.auth.isApprovedBusiness() ? 'B2B' : 'B2C';
    return quote.segmento === expectedSegment ? quote : undefined;
  }

  protected quoteProfileMismatch(): boolean {
    const quote = this.pricing.quoteFor(this.selectedPresentation()?.id);
    return !!quote && quote.segmento !== (this.auth.isApprovedBusiness() ? 'B2B' : 'B2C');
  }

  protected quoteStatus() {
    return this.pricing.statusFor(this.selectedPresentation()?.id);
  }

  protected formatPrice(amount: string): string {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(Number(amount));
  }

  protected hasDiscount(amount: string): boolean {
    return Number(amount) > 0;
  }

  protected retryQuote(): void {
    const presentation = this.selectedPresentation();
    if (presentation) this.pricing.load([presentation.id]);
  }

  protected setQuantity(value: string): void {
    const quantity = Number(value);
    if (Number.isInteger(quantity) && quantity >= 1 && quantity <= 99) this.quantity.set(quantity);
  }

  protected addToCart(): void {
    const product = this.product();
    const presentation = this.selectedPresentation();
    if (!product || !presentation || !product.disponible) return;
    if (!this.auth.user()) {
      void this.router.navigateByUrl('/login');
      return;
    }
    this.addingToCart.set(true);
    this.cartNotice.set('');
    this.orders.addCartItem({
      product_id: product.id,
      presentation_id: presentation.id,
      quantity: this.quantity(),
    }).subscribe({
      next: () => { this.addingToCart.set(false); this.cartNotice.set('Producto agregado al carrito.'); },
      error: (error: unknown) => {
        this.addingToCart.set(false);
        this.cartNotice.set((error as { error?: { message?: string } })?.error?.message ?? 'No se pudo agregar el producto al carrito.');
      },
    });
  }

  private loadProduct(id: string): void {
    this.product.set(null);
    this.error.set('');
    this.loading.set(true);
    if (!UUID_PATTERN.test(id)) {
      this.error.set('No encontramos este producto. Revisa el enlace o vuelve al catálogo.');
      this.loading.set(false);
      return;
    }

    this.api.product(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (product) => {
        this.product.set(product);
        const defaultType = this.auth.isApprovedBusiness() ? 'CAJA' : 'UNIDAD';
        this.selectedType.set(
          product.presentaciones.some((presentation) => presentation.activo && presentation.tipo === defaultType)
            ? defaultType
            : product.presentaciones.find((presentation) => presentation.activo)?.tipo ?? defaultType,
        );
        this.loading.set(false);
      },
      error: (error: unknown) => {
        const notFound = error instanceof HttpErrorResponse && error.status === 404;
        this.error.set(
          notFound
            ? 'No encontramos este producto. Puede haber sido retirado del catálogo.'
            : 'No pudimos cargar el detalle del producto. Intenta nuevamente más tarde.',
        );
        this.loading.set(false);
      },
    });
  }
}
