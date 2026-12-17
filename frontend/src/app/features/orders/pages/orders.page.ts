import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import { OrdersApiService } from '../data-access/orders-api.service';
import { Order, OrderStatus } from '../models/order.models';

const LABELS: Record<OrderStatus, string> = {
  PENDING_REVIEW: 'Pendiente de revisión',
  CONFIRMED: 'Confirmado',
  REJECTED: 'Rechazado',
  PREPARING: 'En preparación',
  READY_FOR_DELIVERY: 'Listo para entrega',
  DELIVERED: 'Entregado',
};

@Component({
  selector: 'app-orders-page',
  imports: [CommonModule, RouterLink],
  templateUrl: './orders.page.html',
})
export class OrdersPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(OrdersApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly orders = signal<Order[]>([]);
  protected readonly loading = signal(false);
  protected readonly busyOrderId = signal('');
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
    const isStaff = this.auth.user()?.roles.some((role) => role === 'ADMIN' || role === 'DISPATCH') ?? false;
    const request = isStaff ? this.api.adminQueue() : this.api.myOrders();
    request.subscribe({
      next: (orders) => { this.orders.set(orders); this.loading.set(false); },
      error: (error) => { this.error.set(error?.error?.message ?? 'No pudimos cargar los pedidos.'); this.loading.set(false); },
    });
  }

  protected statusLabel(status: OrderStatus) { return LABELS[status]; }

  protected nextStatuses(order: Order): OrderStatus[] {
    const roles = this.auth.user()?.roles ?? [];
    if (order.status === 'PENDING_REVIEW') return roles.includes('ADMIN') ? ['CONFIRMED', 'REJECTED'] : [];
    if (order.status === 'CONFIRMED') return ['PREPARING'];
    if (order.status === 'PREPARING') return ['READY_FOR_DELIVERY'];
    if (order.status === 'READY_FOR_DELIVERY') return ['DELIVERED'];
    return [];
  }

  protected setStatus(order: Order, status: OrderStatus) {
    this.busyOrderId.set(order.id);
    this.error.set('');
    this.api.setStatus(order.id, status).subscribe({
      next: () => { this.busyOrderId.set(''); this.notice.set(`Pedido actualizado: ${LABELS[status]}.`); this.load(); },
      error: (error) => { this.busyOrderId.set(''); this.error.set(error?.error?.message ?? 'No se pudo actualizar el estado.'); },
    });
  }
}
