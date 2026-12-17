import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import { OrdersApiService } from '../data-access/orders-api.service';
import { Cart, CartItem } from '../models/order.models';

@Component({
  selector: 'app-cart-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './cart.page.html',
})
export class CartPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(OrdersApiService);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly cart = signal<Cart | null>(null);
  protected readonly loading = signal(false);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');
  private loaded = false;

  private readonly loadAfterSession = effect(() => {
    const user = this.auth.user();
    const restoring = this.auth.restoring();
    if (this.isBrowser && user && !restoring && !this.loaded) this.load();
  });

  ngOnInit() {
    if (this.isBrowser) this.auth.restoreSession();
  }

  protected load() {
    this.loaded = true;
    this.loading.set(true);
    this.error.set('');
    this.api.cart().subscribe({
      next: (cart) => { this.cart.set(cart); this.loading.set(false); },
      error: (error) => { this.error.set(this.message(error)); this.loading.set(false); },
    });
  }

  protected update(item: CartItem, value: string) {
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 99) return;
    this.busy.set(true);
    this.api.updateCartItem(item.id, quantity).subscribe({
      next: () => { this.busy.set(false); this.load(); },
      error: (error) => { this.busy.set(false); this.error.set(this.message(error)); },
    });
  }

  protected remove(item: CartItem) {
    this.busy.set(true);
    this.api.removeCartItem(item.id).subscribe({
      next: () => { this.busy.set(false); this.notice.set('Producto retirado del carrito.'); this.load(); },
      error: (error) => { this.busy.set(false); this.error.set(this.message(error)); },
    });
  }

  protected checkout() {
    this.busy.set(true);
    this.error.set('');
    this.api.checkout().subscribe({
      next: () => { this.busy.set(false); void this.router.navigateByUrl('/pedidos'); },
      error: (error) => { this.busy.set(false); this.error.set(this.message(error)); },
    });
  }

  protected isVerified() {
    return this.auth.user()?.estado_verificacion === 'APPROVED';
  }

  private message(error: { error?: { message?: string; detail?: string }; message?: string }) {
    return error?.error?.message ?? error?.error?.detail ?? error?.message ?? 'No se pudo completar la operación.';
  }
}
