export type OrderStatus =
  | 'PENDING_REVIEW'
  | 'CONFIRMED'
  | 'REJECTED'
  | 'PREPARING'
  | 'READY_FOR_DELIVERY'
  | 'DELIVERED';

export interface CartItem {
  id: string;
  product_id: string;
  product_name: string;
  presentation_id: string;
  presentation_type: 'UNIDAD' | 'CAJA';
  units_per_presentation: number;
  quantity: number;
  unit_price: string;
  line_total: string;
  price_configured: boolean;
}

export interface Cart {
  items: CartItem[];
  subtotal: string;
  currency: 'USD';
}

export interface OrderItem {
  product_id: string;
  product_name: string;
  presentation_id: string;
  presentation_type: 'UNIDAD' | 'CAJA';
  units_per_presentation: number;
  quantity: number;
  unit_price: string;
  line_total: string;
}

export interface OrderHistoryEntry {
  previous_status: OrderStatus | null;
  new_status: OrderStatus;
  actor_user_id: string | null;
  note: string | null;
  changed_at: string;
}

export interface Order {
  id: string;
  user_id: string;
  customer_segment: 'B2B' | 'B2C';
  status: OrderStatus;
  total: string;
  currency: 'USD';
  created_at: string;
  updated_at: string;
  items: OrderItem[];
  history: OrderHistoryEntry[];
}
