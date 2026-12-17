# MS05 Recommendations

Servicio Python 3.12 con FastAPI y MongoDB. MongoDB conserva las reglas de recomendación por evento; el catálogo MS02 aporta productos disponibles y presentaciones; precios MS04 calcula el importe final según la sesión (B2C o B2B). El navegador puede usar la sesión normal de MS01: MS05 reenvía la cookie a MS04. Los cambios de reglas requieren rol `ADMIN`, validado con MS01.

## API

- `GET /health` — estado del servicio.
- `GET /recommendations/events` — eventos activos disponibles.
- `GET /recommendations?event=reunion&budget=50.00` — propone un pedido con productos disponibles y precios vigentes dentro del presupuesto. Acepta las preferencias opcionales `preferred_category_id` y `presentation_type` (`UNIDAD` o `CAJA`). Los campos `items`, `total` y `remaining_budget` detallan el pedido, y `best_order` contiene su título y motivo. Si ningún producto cumple, `best_order` es `null`.
- `GET /recommendations/admin/rules` — reglas activas e inactivas; requiere administrador.
- `POST /recommendations/admin/rules` — crea una regla. JSON: `{ "event": "reunion-amigos", "label": "Reunión", "category_ids": [], "max_products": 3 }`.
- `PATCH /recommendations/admin/rules/{id}` — edita una regla y puede cambiar `active` para publicarla o desactivarla.
- `DELETE /recommendations/admin/rules/{id}` — desactiva la regla sin borrarla.

La regla del evento determina las categorías admitidas y el límite `max_products`. Cuando el evento permite la categoría preferida, se evalúa primero. El servicio selecciona hasta un producto por categoría y prioriza la presentación solicitada si cabe en el saldo. Entre presentaciones con la misma prioridad, elige la más económica. Si no puede aplicar una preferencia, explica que el pedido incluye alternativas.

Cada producto tiene una cotización de MS04 y una presentación activa y disponible. Las cotizaciones B2B solo permiten recomendar cajas. Se consultan hasta 100 presentaciones por solicitud a MS04.

## Configuración local

Variables: `MONGODB_URI`, `MONGODB_DATABASE` (`recommendations_db`), `MONGODB_USERNAME`, `MONGODB_PASSWORD`, `MONGODB_AUTH_SOURCE`, `CATALOG_SERVICE_URL`, `PRICING_SERVICE_URL` y `AUTH_SERVICE_URL`. Arranque y pruebas desde esta carpeta: `uv sync --group dev`, `uv run uvicorn app.main:app --reload --port 8000` y `uv run pytest`.
