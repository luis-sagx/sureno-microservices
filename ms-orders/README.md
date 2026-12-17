# MS03 — Pedidos

Microservicio NestJS/TypeScript con PostgreSQL propio (`orders_db`). MS03 administra el carrito persistente y las solicitudes de pedido; no almacena credenciales de clientes ni consulta directamente la base de datos de otro servicio. Comprueba sesión y roles consultando MS01, productos/presentaciones con MS02 y precios con MS04. Los pedidos conservan el precio, nombre y presentación cotizados al momento de su creación.

## API

Las rutas protegidas aceptan la cookie `sureno_session` o un encabezado Bearer.

- `GET /health` — estado del servicio.
- `GET /orders/cart` — carrito del usuario autenticado con cotización actual y subtotal.
- `POST /orders/cart/items` — agrega la cantidad solicitada a la línea existente (tope de 99). JSON: `{ "product_id": "<uuid>", "presentation_id": "<uuid>", "quantity": 2 }`.
- `PATCH /orders/cart/items/{cart_item_id}` — modifica cantidad (1–99).
- `DELETE /orders/cart/items/{cart_item_id}` — elimina una línea del carrito.
- `POST /orders` — registra el carrito como pedido `PENDING_REVIEW`, usando los precios actuales de MS04, y vacía el carrito dentro de la misma transacción.
- `GET /orders` y `GET /orders/{order_id}` — historial/detalle propio. Un cliente no puede consultar pedidos ajenos.
- `GET /orders/admin/queue` — cola global para `ADMIN` y `DISPATCH`.
- `PATCH /orders/admin/{order_id}/status` — actualiza el estado y agrega al historial el actor, fecha y nota opcional.

Estados: `PENDING_REVIEW → CONFIRMED → PREPARING → READY_FOR_DELIVERY → DELIVERED`; un administrador también puede rechazar una solicitud pendiente (`REJECTED`). Solo `ADMIN` confirma o rechaza solicitudes pendientes. La confirmación y cada transición se persisten con su historial.

Reglas: se exige identidad verificada para comprar; una cuenta `CUSTOMER_B2B` aprobada solo compra presentaciones `CAJA`; B2C acepta `UNIDAD` y `CAJA`, con subtotal mínimo de USD 20.00 según RF-14. La historia HU-06 del documento menciona USD 10.00; debe corregirse esa inconsistencia antes de cambiar la regla implementada. No se procesan pagos ni se reserva inventario.

## Variables y desarrollo local

`ORDERS_DB_HOST`, `ORDERS_DB_PORT`, `ORDERS_DB_USER`, `ORDERS_DB_PASSWORD`, `ORDERS_DB_NAME`, `AUTH_SERVICE_URL`, `CATALOG_SERVICE_URL` y `PRICING_SERVICE_URL`. La migración crea carrito, pedidos, líneas con snapshots y auditoría de estados. Desde esta carpeta: `pnpm install --frozen-lockfile`, `pnpm start:dev`, `pnpm lint`, `pnpm test` y, con PostgreSQL disponible, `pnpm test:e2e`.
