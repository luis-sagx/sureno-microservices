# MS07 Chatbot

Servicio Python 3.12 con FastAPI y MongoDB. Responde con preguntas frecuentes redactadas y administradas por Sureño. En esta versión no genera texto con un modelo de IA: normaliza mayúsculas y tildes, ignora palabras de enlace, unifica formas comunes y reconoce términos relacionados (por ejemplo, “tienda” y “negocio”, o “inventario” y “existencias”). También puede resolver consultas breves como “registro”, “precios”, “recomendaciones” y “recetas”. Si una palabra coincide con una única palabra clave de FAQ, prioriza esa respuesta. Si no hay suficiente relación, ofrece temas de ayuda que el cliente puede probar.

Las preguntas iniciales cubren registro individual y comercial, creación y seguimiento de pedidos, precios por presentación, recomendaciones por evento y presupuesto, recetas de cócteles, verificación de identidad y disponibilidad. Las respuestas indican las rutas de la aplicación cuando corresponde, como `/registro`, `/catalogo`, `/carrito`, `/pedidos`, `/recomendaciones` y `/cocteles`.

## API

- `GET /health` — estado del servicio.
- `GET /chatbot/faqs` — FAQ activas.
- `POST /chatbot/query` — recibe `{ "question": "¿Cómo solicito una cuenta comercial?" }` y devuelve `matched`, `answer`, `faq_id` y, si hay coincidencia, `question`.
- `GET /chatbot/admin/faqs` — todas las FAQ, requiere administrador.
- `POST /chatbot/admin/faqs` — crea FAQ con `question`, `answer`, `keywords` y `category`.
- `PATCH /chatbot/admin/faqs/{id}` — edita una FAQ.
- `PATCH /chatbot/admin/faqs/{id}/active?active=true|false` — publica u oculta una FAQ.

Las preguntas iniciales se insertan de forma idempotente al consultar el servicio. Las FAQ administradas persisten en `chatbot_db`; cada entrada incluye fechas y el identificador del administrador que la modificó. La administración requiere sesión MS01 con rol `ADMIN`.

## Configuración local

Variables: `MONGODB_URI`, `MONGODB_DATABASE` (`chatbot_db`), `MONGODB_USERNAME`, `MONGODB_PASSWORD`, `MONGODB_AUTH_SOURCE` y `AUTH_SERVICE_URL`. Arranque y pruebas desde esta carpeta: `uv sync --group dev`, `uv run uvicorn app.main:app --reload --port 8000` y `uv run pytest`.
