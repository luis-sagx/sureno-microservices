# MS06 Cocktails

Servicio Python 3.12 con FastAPI y MongoDB. Mantiene recetas, instrucciones y referencias a productos del catálogo MS02. Antes de guardar una receta, verifica que cada producto relacionado siga publicado en el catálogo. La gestión exige rol `ADMIN` validado a través de MS01; recetas inactivas se ocultan de las rutas públicas y pueden volver a publicarse.

## API

- `GET /health` — estado del servicio.
- `GET /cocktails` — recetas activas; admite `product_id` para filtrar por producto relacionado.
- `GET /cocktails/{recipe_id}` — detalle de una receta activa.
- `GET /cocktails/admin/recipes` — todas las recetas, requiere administrador.
- `POST /cocktails/admin/recipes` — crea receta con `name`, `description`, `ingredients`, `preparation` y `related_product_ids`.
- `PATCH /cocktails/admin/recipes/{id}` — edita los datos de una receta y vuelve a validar productos.
- `PATCH /cocktails/admin/recipes/{id}/active?active=true|false` — publica u oculta la receta.

La validación exige nombre, al menos un ingrediente, un paso de preparación y un producto relacionado. No incluye disponibilidad de alcohol, cantidades/medidas estructuradas ni imágenes en esta versión; los ingredientes y pasos se guardan como listas de texto.

## Configuración local

Variables: `MONGODB_URI`, `MONGODB_DATABASE` (`cocktails_db`), `MONGODB_USERNAME`, `MONGODB_PASSWORD`, `MONGODB_AUTH_SOURCE`, `CATALOG_SERVICE_URL` y `AUTH_SERVICE_URL`. Arranque y pruebas desde esta carpeta: `uv sync --group dev`, `uv run uvicorn app.main:app --reload --port 8000` y `uv run pytest`.
