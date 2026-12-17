# MS05 Recommendations

Servicio Python 3.12 con FastAPI y MongoDB. MongoDB conserva las reglas de recomendación por evento; el catálogo MS02 aporta productos disponibles y presentaciones; precios MS04 calcula el importe final según la sesión (B2C o B2B). El navegador puede usar la sesión normal de MS01: MS05 reenvía la cookie a MS04. Los cambios de reglas requieren rol `ADMIN`, validado con MS01.

## API

- `GET /health` — estado del servicio.
- `GET /recommendations/events` — eventos activos disponibles.
- `GET /recommendations?event=reunion&budget=50.00` — selecciona productos disponibles, con precios configurados, dentro del presupuesto. Devuelve productos, total, saldo y una explicación. Si la regla no limita categorías, considera todas las categorías; si las limita, escoge como máximo un producto por categoría priorizada hasta `max_products`.
- `GET /recommendations/admin/rules` — reglas activas e inactivas; requiere administrador.
- `POST /recommendations/admin/rules` — crea una regla. JSON: `{ "event": "reunion-amigos", "label": "Reunión", "category_ids": [], "max_products": 3 }`.
- `PATCH /recommendations/admin/rules/{id}` — edita una regla y puede cambiar `active` para publicarla o desactivarla.
- `DELETE /recommendations/admin/rules/{id}` — desactiva la regla sin borrarla.

La selección es determinista: prioriza categorías de la regla, usa precios cotizados por MS04 y elige el producto elegible de menor precio por categoría. No inventa precios ni agrega productos agotados o presentaciones inactivas. Las cotizaciones se consultan en grupos de hasta 100 presentaciones.

## Configuración local

Variables: `MONGODB_URI`, `MONGODB_DATABASE` (`recommendations_db`), `MONGODB_USERNAME`, `MONGODB_PASSWORD`, `MONGODB_AUTH_SOURCE`, `CATALOG_SERVICE_URL`, `PRICING_SERVICE_URL` y `AUTH_SERVICE_URL`. Arranque y pruebas desde esta carpeta: `uv sync --group dev`, `uv run uvicorn app.main:app --reload --port 8000` y `uv run pytest`.
