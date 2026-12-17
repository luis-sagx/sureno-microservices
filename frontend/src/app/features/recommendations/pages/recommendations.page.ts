import { CommonModule, isPlatformBrowser, ViewportScroller } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import { CatalogApiService } from '../../catalog/data-access/catalog-api.service';
import { Category } from '../../catalog/models/catalog.models';
import { OrdersApiService } from '../../orders/data-access/orders-api.service';
import { RecommendationsApiService } from '../data-access/recommendations-api.service';
import { RecommendedProduct, RecommendationEvent, RecommendationResult, RecommendationStrategy } from '../models/recommendation.models';

@Component({
  selector: 'app-recommendations-page',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './recommendations.page.html',
})
export class RecommendationsPage implements OnInit {
  private readonly api = inject(RecommendationsApiService);
  private readonly catalog = inject(CatalogApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly orders = inject(OrdersApiService);
  private readonly router = inject(Router);
  private readonly viewportScroller = inject(ViewportScroller);
  protected readonly auth = inject(AuthService);
  protected readonly events = signal<RecommendationEvent[]>([]);
  protected readonly categories = signal<Category[]>([]);
  protected readonly result = signal<RecommendationResult | null>(null);
  protected readonly loading = signal(false);
  protected readonly loadingEvents = signal(false);
  protected readonly error = signal('');
  protected readonly addingPresentation = signal<string | null>(null);
  protected readonly cartNotice = signal<{ presentationId: string; message: string } | null>(null);
  protected event = '';
  protected budget = 50;
  protected targetBottles: number | null = 4;
  protected strategy: RecommendationStrategy = 'variedad';
  protected preferredCategory = '';
  protected preferredPresentation: RecommendedProduct['presentation_type'] | '' = '';

  ngOnInit() {
    if (!this.isBrowser) return;
    this.loadingEvents.set(true);
    this.api.events().subscribe({
      next: (events) => {
        this.events.set(events);
        this.event = events[0]?.event ?? '';
        this.loadingEvents.set(false);
      },
      error: () => {
        this.error.set('No pudimos cargar los tipos de evento. Inténtalo nuevamente.');
        this.loadingEvents.set(false);
      },
    });
    this.catalog.categories().subscribe({
      next: (categories) => this.categories.set(categories.filter((category) => category.activo)),
      error: () => this.categories.set([]),
    });
  }

  protected search() {
    if (this.loading() || !this.event) return;
    const target = this.targetBottles;
    if (target === null || !Number.isInteger(target) || target < 1 || target > 99) {
      this.error.set('Elige una cantidad estimada de 1 a 99 botellas.');
      return;
    }
    if (!Number.isFinite(this.budget) || this.budget < 1 || this.budget > 10_000) {
      this.error.set('Ingresa un presupuesto de $1 a $10 000.');
      return;
    }
    this.error.set('');
    this.result.set(null);
    this.loading.set(true);
    this.api.recommend(this.event, this.budget, {
      preferred_category_id: this.preferredCategory || undefined,
      presentation_type: this.auth.isApprovedBusiness() ? 'CAJA' : this.preferredPresentation || undefined,
      target_bottles: target,
      strategy: this.strategy,
    }).subscribe({
      next: (result) => {
        this.result.set(result);
        this.cartNotice.set(null);
        this.loading.set(false);
      },
      error: () => {
        this.error.set('No pudimos generar sugerencias. Revisa tu conexión e inténtalo otra vez.');
        this.loading.set(false);
      },
    });
  }

  protected scrollToTop() {
    this.viewportScroller.scrollToPosition([0, 0]);
  }

  protected addToCart(item: RecommendedProduct): void {
    if (!this.auth.user()) {
      void this.router.navigateByUrl('/login');
      return;
    }
    if (this.addingPresentation()) return;

    this.cartNotice.set(null);
    this.addingPresentation.set(item.presentation_id);
    this.orders.addCartItem({
      product_id: item.product_id,
      presentation_id: item.presentation_id,
      quantity: item.quantity ?? 1,
    }).subscribe({
      next: () => {
        this.addingPresentation.set(null);
        this.cartNotice.set({ presentationId: item.presentation_id, message: 'Cantidad guardada en tu carrito.' });
      },
      error: (error: unknown) => {
        this.addingPresentation.set(null);
        const message = (error as { error?: { message?: string } })?.error?.message ?? 'No se pudo agregar el producto al carrito.';
        this.cartNotice.set({ presentationId: item.presentation_id, message });
      },
    });
  }
}
