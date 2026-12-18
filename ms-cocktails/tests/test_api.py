from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import create_app


class FakeRepository:
    def __init__(self):
        self.created = None
        self.seeded = None
        self.refreshed = []

    def list_recipes(self, product_id=None, include_inactive=False):
        return [{"id": "recipe-1", "name": "Mojito", "related_product_ids": ["product-1"]}]

    def get_recipe(self, recipe_id, include_inactive=False):
        return None

    def create_recipe(self, values):
        self.created = values
        return {"id": "recipe-1", **values}

    def update_recipe(self, recipe_id, values):
        return {"id": recipe_id, **values}

    def seed_if_empty(self, recipes):
        self.seeded = recipes

    def refresh_seeded_preparation(self, name, previous, replacement):
        self.refreshed.append((name, previous, replacement))


class FakeCatalog:
    def __init__(self):
        self.product_ids = None

    def validate_products(self, product_ids):
        self.product_ids = product_ids

    def product_ids_by_name(self, names):
        return {"Caña Sureña": "product-cana", "Blue Vodka": "product-vodka", "Ron Oro": "product-ron"}


class FakeSessions:
    def require_admin(self, cookie):
        if cookie != "admin-session":
            raise HTTPException(status_code=401, detail="Debes iniciar sesión.")
        return "admin-1"


def test_admin_recipe_creation_validates_product_links_and_records_actor():
    repository, catalog = FakeRepository(), FakeCatalog()
    client = TestClient(create_app(repository, catalog, FakeSessions()))

    response = client.post(
        "/cocktails/admin/recipes",
        headers={"cookie": "admin-session"},
        json={"name": "Mojito", "ingredients": ["Ron", "Menta"], "preparation": ["Mezclar"],
              "related_product_ids": ["product-1"]},
    )

    assert response.status_code == 201
    assert catalog.product_ids == ["product-1"]
    assert repository.created["created_by"] == "admin-1"


def test_public_recipe_list_can_filter_by_catalog_product():
    repository = FakeRepository()
    client = TestClient(create_app(repository, FakeCatalog(), FakeSessions()))

    response = client.get("/cocktails?product_id=product-1")

    assert response.status_code == 200
    assert response.json()[0]["name"] == "Mojito"


def test_application_seeds_default_recipes_from_catalog_when_repository_is_empty():
    repository, catalog = FakeRepository(), FakeCatalog()

    with TestClient(create_app(repository, catalog, FakeSessions())):
        pass

    assert len(repository.seeded) == 3
    assert repository.seeded[0]["related_product_ids"] == ["product-cana"]
    assert [name for name, _, _ in repository.refreshed] == ["Blue Citrus", "Ron Oro con cítricos"]
    assert all(len(previous) == 3 and len(replacement) >= 5 for _, previous, replacement in repository.refreshed)


def test_health_recipe_detail_admin_listing_updates_and_activation():
    repository, catalog = FakeRepository(), FakeCatalog()
    client = TestClient(create_app(repository, catalog, FakeSessions()))
    headers = {"cookie": "admin-session"}
    assert client.get("/health").json()["service"] == "ms-cocktails"
    assert client.get("/cocktails/unknown").status_code == 404
    assert client.get("/cocktails/admin/recipes", headers=headers).status_code == 200
    body = {"name": " Mojito ", "description": " Fresco ", "ingredients": [" Ron ", " "],
            "preparation": [" Mezclar "], "related_product_ids": [" p1 ", "p1"]}
    updated = client.patch("/cocktails/admin/recipes/r1", headers=headers, json=body)
    assert updated.status_code == 200
    assert updated.json()["name"] == "Mojito"
    assert catalog.product_ids == ["p1"]
    assert client.patch("/cocktails/admin/recipes/r1/active?active=false", headers=headers).json()["active"] is False


def test_recipe_detail_returns_existing_recipe():
    class ExistingRepository(FakeRepository):
        def get_recipe(self, recipe_id, include_inactive=False):
            return {"id": recipe_id, "name": "Mojito"}

    response = TestClient(create_app(ExistingRepository(), FakeCatalog(), FakeSessions())).get("/cocktails/r1")
    assert response.status_code == 200
    assert response.json()["name"] == "Mojito"


def test_recipe_update_and_activation_return_404_when_recipe_is_missing():
    class MissingRepository(FakeRepository):
        def update_recipe(self, recipe_id, values): return None

    client = TestClient(create_app(MissingRepository(), FakeCatalog(), FakeSessions()))
    headers = {"cookie": "admin-session"}
    body = {"name": "Mojito", "ingredients": ["Ron"], "preparation": ["Mezclar"], "related_product_ids": ["p1"]}
    assert client.patch("/cocktails/admin/recipes/unknown", headers=headers, json=body).status_code == 404
    assert client.patch("/cocktails/admin/recipes/unknown/active?active=true", headers=headers).status_code == 404


def test_recipe_creation_rejects_blank_required_values():
    client = TestClient(create_app(FakeRepository(), FakeCatalog(), FakeSessions()))
    response = client.post("/cocktails/admin/recipes", headers={"cookie": "admin-session"}, json={
        "name": " ", "ingredients": [" "], "preparation": [" "], "related_product_ids": [" "],
    })
    assert response.status_code == 422


def test_startup_logs_a_warning_if_default_recipe_loading_fails(caplog):
    class FailingCatalog(FakeCatalog):
        def product_ids_by_name(self, names): raise RuntimeError("catalog offline")

    with TestClient(create_app(FakeRepository(), FailingCatalog(), FakeSessions())):
        pass
    assert "No se pudieron cargar las recetas iniciales" in caplog.text
