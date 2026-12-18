import logging
from contextlib import asynccontextmanager
from typing import Annotated

from fastapi import FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field

from app.application.default_recipes import DEFAULT_RECIPES, default_recipes
from app.application.ports import CatalogPort, RecipeRepository, SessionPort
from app.domain.recipes import RecipeInput, RecipeValidationError, validate_recipe
from app.infrastructure.http_clients import CatalogHttpClient, SessionHttpClient
from app.infrastructure.mongo import MongoRecipeRepository

logger = logging.getLogger(__name__)


class RecipeBody(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    description: str = Field(default="", max_length=500)
    ingredients: list[str] = Field(min_length=1, max_length=40)
    preparation: list[str] = Field(min_length=1, max_length=30)
    related_product_ids: list[str] = Field(min_length=1, max_length=20)


def create_app(
    repository: RecipeRepository | None = None,
    catalog: CatalogPort | None = None,
    sessions: SessionPort | None = None,
) -> FastAPI:
    recipes = repository or MongoRecipeRepository()
    catalog_client = catalog or CatalogHttpClient()
    session_client = sessions or SessionHttpClient()
    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        try:
            for recipe in DEFAULT_RECIPES:
                if previous := recipe.get("previous_preparation"):
                    recipes.refresh_seeded_preparation(recipe["name"], previous, recipe["preparation"])
            product_ids = catalog_client.product_ids_by_name(
                [recipe["product_name"] for recipe in DEFAULT_RECIPES]
            )
            recipes.seed_if_empty(default_recipes(product_ids))
        except Exception:
            logger.warning("No se pudieron cargar las recetas iniciales de cócteles.", exc_info=True)
        yield

    app = FastAPI(title="Sureño MS06 Cocktails", version="1.0.0", lifespan=lifespan)

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "ms-cocktails"}

    @app.get("/cocktails")
    def list_recipes(product_id: str | None = None) -> list[dict]:
        return recipes.list_recipes(product_id=product_id)

    @app.get("/cocktails/{recipe_id}")
    def get_recipe(recipe_id: str) -> dict:
        item = recipes.get_recipe(recipe_id)
        if not item:
            raise HTTPException(status_code=404, detail="No se encontró la receta.")
        return item

    @app.get("/cocktails/admin/recipes")
    def list_admin_recipes(cookie: Annotated[str | None, Header(alias="cookie")] = None) -> list[dict]:
        session_client.require_admin(cookie)
        return recipes.list_recipes(include_inactive=True)

    @app.post("/cocktails/admin/recipes", status_code=201)
    def create_recipe(body: RecipeBody, cookie: Annotated[str | None, Header(alias="cookie")] = None) -> dict:
        actor = session_client.require_admin(cookie)
        validated = _validated_input(body)
        catalog_client.validate_products(list(validated.related_product_ids))
        return recipes.create_recipe({
            "name": validated.name,
            "description": body.description.strip(),
            "ingredients": list(validated.ingredients),
            "preparation": list(validated.preparation),
            "related_product_ids": list(validated.related_product_ids),
            "created_by": actor,
            "updated_by": actor,
        })

    @app.patch("/cocktails/admin/recipes/{recipe_id}")
    def update_recipe(recipe_id: str, body: RecipeBody, cookie: Annotated[str | None, Header(alias="cookie")] = None) -> dict:
        actor = session_client.require_admin(cookie)
        validated = _validated_input(body)
        catalog_client.validate_products(list(validated.related_product_ids))
        item = recipes.update_recipe(recipe_id, {
            "name": validated.name,
            "description": body.description.strip(),
            "ingredients": list(validated.ingredients),
            "preparation": list(validated.preparation),
            "related_product_ids": list(validated.related_product_ids),
            "updated_by": actor,
        })
        if not item:
            raise HTTPException(status_code=404, detail="No se encontró la receta.")
        return item

    @app.patch("/cocktails/admin/recipes/{recipe_id}/active")
    def set_recipe_active(
        recipe_id: str,
        active: bool = Query(...),
        cookie: Annotated[str | None, Header(alias="cookie")] = None,
    ) -> dict:
        actor = session_client.require_admin(cookie)
        item = recipes.update_recipe(recipe_id, {"active": active, "updated_by": actor})
        if not item:
            raise HTTPException(status_code=404, detail="No se encontró la receta.")
        return item

    return app


def _validated_input(body: RecipeBody) -> RecipeInput:
    try:
        return validate_recipe(
            RecipeInput(
                name=body.name,
                ingredients=tuple(body.ingredients),
                preparation=tuple(body.preparation),
                related_product_ids=tuple(body.related_product_ids),
            )
        )
    except RecipeValidationError as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


app = create_app()
