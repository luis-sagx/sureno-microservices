# Sureño microservices

## Start the local stack

1. Copy `.env.example` to `.env` and replace every `change-this-...` value with a local secret.
2. Build and start all seven microservices, PostgreSQL, MongoDB, and the Angular frontend from the repository root:

   ```sh
   docker compose --env-file .env.example up --build -d
   docker compose --env-file .env.example ps
   ```

Compose serves the Angular frontend at `http://localhost:4200` and starts MS01 auth at port 3001, MS02 catalog at 3002, MS03 orders at 3003, MS04 prices at 3004, MS05 recommendations at 3005, MS06 cocktails at 3006, and MS07 chatbot at 3007. Services call each other by Compose service name on the internal network. The NestJS services use PostgreSQL databases `auth_db`, `catalog_db`, `orders_db`, and `prices_db`; the Python services have separate Mongo databases `recommendations_db`, `cocktails_db`, and `chatbot_db`, each with a least-privilege account. The Mongo bootstrap job provisions users on both fresh and existing Mongo volumes. Use the root/admin credentials only for local administration.

MS04 applies its PostgreSQL migration and idempotent reference price seed after MS02 is healthy. The frontend Docker proxy and all inter-service clients use the internal Compose addresses. To run MS01/MS02/MS04 directly on the host for development, stop their Compose containers first and configure their database hosts and peer URLs for localhost.

The PostgreSQL initialization script runs when its data volume is first created. To reinitialize local databases from scratch, remove the local database volumes and start again:

```sh
docker compose down -v
docker compose up --build -d
```

This deletes local database data. Keep `.env` private; `.gitignore` excludes it.

## Local connection settings

The host ports default to PostgreSQL `5432` and MongoDB `27017`; override them with `POSTGRES_PORT` and `MONGO_PORT`. PostgreSQL service accounts are `auth_app`, `catalog_app`, `orders_app`, and `prices_app`. MongoDB service accounts are `recommendations_app`, `cocktails_app`, and `chatbot_app`, each with access only to its own database. From another Compose container, use hostnames `postgres` and `mongo` with their internal ports `5432` and `27017`.

The bootstrap accounts are `POSTGRES_ADMIN_USER` / `POSTGRES_ADMIN_PASSWORD` and `MONGO_ROOT_USERNAME` / `MONGO_ROOT_PASSWORD`. Do not put bootstrap credentials in application database URLs.

## Services and APIs

MS05–MS07 use Python 3.12, FastAPI, PyMongo, and a committed `uv.lock`. Run a Python service directly from its directory with `uv sync` followed by `uv run uvicorn app.main:app --reload --port 8000`. Run its unit and API tests with `uv run pytest`. Swagger UI is available at `/docs` on each Python service port.

| Service | Port | Main API routes |
| --- | ---: | --- |
| MS01 Auth | 3001 | `/sessions`, `/identity` |
| MS02 Catalog | 3002 | `/catalog/products`, `/catalog/categories` |
| MS03 Orders | 3003 | `/orders/cart`, `/orders`, `/orders/admin/queue` |
| MS04 Prices | 3004 | `/prices/quotes`, `/prices/admin/prices` |
| MS05 Recommendations | 3005 | `/recommendations`, `/recommendations/events`, `/recommendations/admin/rules` |
| MS06 Cocktails | 3006 | `/cocktails`, `/cocktails/{recipe_id}`, `/cocktails/admin/recipes` |
| MS07 Chatbot | 3007 | `/chatbot/query`, `/chatbot/faqs`, `/chatbot/admin/faqs` |

MS01–MS04 use NestJS/TypeScript and PostgreSQL. MS05–MS07 use Python/FastAPI and MongoDB. All seven services start with the Compose stack; the Python services also support direct local runs with `uv`.

## Architecture

See [the hexagonal architecture guide](docs/architecture/hexagonal-auth-catalog.md) for the layer boundaries and dependency direction used by the TypeScript services.

## Database contract smoke test

Run the local provisioning contract checks with:

```sh
node --test infra/tests/database-provisioning.test.mjs
```
