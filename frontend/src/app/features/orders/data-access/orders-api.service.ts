import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Cart, Order, OrderStatus } from '../models/order.models';

const API = '/api/orders';

@Injectable({ providedIn: 'root' })
export class OrdersApiService {
  private readonly http = inject(HttpClient);

  cart(): Observable<Cart> {
    return this.http.get<Cart>(`${API}/cart`, { withCredentials: true });
  }

  addCartItem(input: { product_id: string; presentation_id: string; quantity: number }) {
    return this.http.post(`${API}/cart/items`, input, { withCredentials: true });
  }

  updateCartItem(id: string, quantity: number) {
    return this.http.patch(`${API}/cart/items/${encodeURIComponent(id)}`, { quantity }, { withCredentials: true });
  }

  removeCartItem(id: string) {
    return this.http.delete(`${API}/cart/items/${encodeURIComponent(id)}`, { withCredentials: true });
  }

  checkout() {
    return this.http.post<Order>(API, {}, { withCredentials: true });
  }

  myOrders(): Observable<Order[]> {
    return this.http.get<Order[]>(API, { withCredentials: true });
  }

  adminQueue(): Observable<Order[]> {
    return this.http.get<Order[]>(`${API}/admin/queue`, { withCredentials: true });
  }

  setStatus(id: string, status: OrderStatus, note?: string) {
    return this.http.patch<Order>(`${API}/admin/${encodeURIComponent(id)}/status`, { status, note }, { withCredentials: true });
  }
}
