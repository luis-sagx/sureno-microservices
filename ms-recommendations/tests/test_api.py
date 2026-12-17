from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.main import create_app


class FakeRepository:
    def find_rule(self, event):
        return {"id": "rule-1", "event": "reunion", "category_ids": [], "max_products": 3} if event == "reunion" else None

    def list_rules(self, include_inactive=False):
        return [{"id": "rule-1", "event": "reunion", "label": "Reunión", "active": True}]

    def create_rule(self, values):
        return {"id": "rule-new", **values}

    def update_rule(self, rule_id, values):
        return {"id": rule_id, **values}


class FakeCatalog:
    def available_products(self):
        return [{"id": "prod-1", "nombre": "Ron", "category_id": "cat-1", "disponible": True,
                 "presentaciones": [{"id": "presentation-1", "tipo": "UNIDAD", "activo": True}]}]


class FakePricing:
    def __init__(self):
        self.cookie = None

    def quotes(self, presentation_ids, cookie):
        self.cookie = cookie
        return [{"presentation_id": "presentation-1", "configured": True, "final_amount": "12.50"}]


class FakeSessions:
    def require_admin(self, cookie):
        if cookie != "admin-session":
            raise HTTPException(status_code=401, detail="Debes iniciar sesión.")
        return "admin-1"


def test_recommendation_api_uses_live_catalog_and_price_quote():
    pricing = FakePricing()
    client = TestClient(create_app(FakeRepository(), FakeCatalog(), pricing, FakeSessions()))

    response = client.get("/recommendations?event=reunion&budget=20.00", headers={"cookie": "customer-session"})

    assert response.status_code == 200
    assert response.json()["items"][0]["product_id"] == "prod-1"
    assert response.json()["total"] == "12.50"
    assert response.json()["best_order"]["title"]
    assert pricing.cookie == "customer-session"


def test_recommendation_api_exposes_quantity_price_and_target_coverage():
    client = TestClient(create_app(FakeRepository(), FakeCatalog(), FakePricing(), FakeSessions()))

    response = client.get("/recommendations?event=reunion&budget=30&target_bottles=3&strategy=ahorro")
    body = response.json()

    assert response.status_code == 200
    assert body["target_bottles"] == 3
    assert body["total_bottles"] == 2
    assert body["total"] == "25.00"
    assert body["remaining_budget"] == "5.00"
    assert {key: body["items"][0][key] for key in ("amount", "quantity", "units_per_presentation", "line_total")} == {
        "amount": "12.50", "quantity": 2, "units_per_presentation": 1, "line_total": "25.00",
    }
    assert "2 de 3 botellas" in body["best_order"]["reason"]
    assert client.get("/recommendations?event=reunion&budget=30&target_bottles=100").status_code == 422
    assert client.get("/recommendations?event=reunion&budget=30&strategy=otro").status_code == 422


def test_recommendation_api_explains_box_that_exceeds_the_bottle_target():
    class BoxCatalog(FakeCatalog):
        def available_products(self):
            product = super().available_products()[0]
            product["presentaciones"][0].update(tipo="CAJA", unidades_por_presentacion=6)
            return [product]

    client = TestClient(create_app(FakeRepository(), BoxCatalog(), FakePricing(), FakeSessions()))
    body = client.get("/recommendations?event=reunion&budget=30&target_bottles=5").json()

    assert body["items"][0]["quantity"] == 1
    assert body["items"][0]["units_per_presentation"] == 6
    assert body["total_bottles"] == 6
    assert "6 botellas para una meta de 5" in body["best_order"]["reason"]


def test_recommendation_reports_matches_and_fallback_for_preferences():
    client = TestClient(create_app(FakeRepository(), FakeCatalog(), FakePricing(), FakeSessions()))
    matches = client.get("/recommendations?event=reunion&budget=20&preferred_category_id=cat-1&presentation_type=UNIDAD")
    fallback = client.get("/recommendations?event=reunion&budget=20&preferred_category_id=cat-2&presentation_type=CAJA")
    invalid = client.get("/recommendations?event=reunion&budget=20&presentation_type=BOLSA")

    assert "categoría preferida" in matches.json()["best_order"]["reason"]
    assert "unidad" in matches.json()["items"][0]["reason"]
    assert "alternativas" in fallback.json()["best_order"]["reason"]
    assert invalid.status_code == 422


def test_business_recommendation_excludes_units_even_with_a_configured_quote():
    class BusinessPricing(FakePricing):
        def quotes(self, presentation_ids, cookie):
            return [{**quote, "segmento": "B2B"} for quote in super().quotes(presentation_ids, cookie)]

    client = TestClient(create_app(FakeRepository(), FakeCatalog(), BusinessPricing(), FakeSessions()))
    response = client.get("/recommendations?event=reunion&budget=20&presentation_type=UNIDAD")

    assert response.json()["items"] == []
    assert response.json()["best_order"] is None


def test_recommendation_rules_require_admin_session():
    client = TestClient(create_app(FakeRepository(), FakeCatalog(), FakePricing(), FakeSessions()))

    response = client.get("/recommendations/admin/rules")

    assert response.status_code == 401


def test_admin_can_reactivate_a_rule():
    client = TestClient(create_app(FakeRepository(), FakeCatalog(), FakePricing(), FakeSessions()))

    response = client.patch(
        "/recommendations/admin/rules/507f1f77bcf86cd799439011",
        headers={"cookie": "admin-session"},
        json={"event": "reunion", "label": "Reunión", "category_ids": [], "max_products": 3, "active": True},
    )

    assert response.status_code == 200
    assert response.json()["active"] is True


def test_health_events_and_unknown_event_routes():
    client = TestClient(create_app(FakeRepository(), FakeCatalog(), FakePricing(), FakeSessions()))
    assert client.get("/health").json()["status"] == "ok"
    assert client.get("/recommendations/events").json() == [{"event": "reunion", "label": "Reunión"}]
    assert client.get("/recommendations?event=unknown&budget=20").status_code == 404


def test_recommendations_return_empty_result_when_quotes_are_unconfigured():
    class NoQuotePricing:
        def quotes(self, presentation_ids, cookie):
            return [
                {"presentation_id": "missing", "configured": True, "final_amount": "1"},
                {"presentation_id": "presentation-1", "configured": False, "final_amount": "1"},
                {"presentation_id": "presentation-1", "configured": True, "final_amount": None},
            ]

    response = TestClient(create_app(FakeRepository(), FakeCatalog(), NoQuotePricing(), FakeSessions())).get(
        "/recommendations?event=reunion&budget=20"
    )
    assert response.status_code == 200
    assert response.json()["items"] == []
    assert response.json()["best_order"] is None
    assert response.json()["message"]


def test_admin_can_list_create_and_deactivate_rules_and_missing_update_returns_404():
    repository = FakeRepository()
    client = TestClient(create_app(repository, FakeCatalog(), FakePricing(), FakeSessions()))
    headers = {"cookie": "admin-session"}
    assert client.get("/recommendations/admin/rules", headers=headers).status_code == 200
    created = client.post("/recommendations/admin/rules", headers=headers, json={
        "event": "  FIESTA  ", "label": "Fiesta", "category_ids": [], "max_products": 2,
    })
    assert created.status_code == 201
    assert created.json()["event"] == "fiesta"
    assert client.delete("/recommendations/admin/rules/r1", headers=headers).json()["active"] is False

    class MissingRepository(FakeRepository):
        def update_rule(self, rule_id, values):
            return None

    missing = TestClient(create_app(MissingRepository(), FakeCatalog(), FakePricing(), FakeSessions()))
    body = {"event": "reunion", "label": "Reunión", "category_ids": [], "max_products": 3}
    assert missing.patch("/recommendations/admin/rules/unknown", headers=headers, json=body).status_code == 404
    assert missing.delete("/recommendations/admin/rules/unknown", headers=headers).status_code == 404


def test_duplicate_rule_is_conflict_and_other_storage_errors_are_not_swallowed():
    class DuplicateKeyError(Exception):
        pass

    class DuplicateRepository(FakeRepository):
        def create_rule(self, values):
            raise DuplicateKeyError()

    client = TestClient(create_app(DuplicateRepository(), FakeCatalog(), FakePricing(), FakeSessions()))
    response = client.post("/recommendations/admin/rules", headers={"cookie": "admin-session"}, json={
        "event": "fiesta", "label": "Fiesta", "category_ids": [], "max_products": 2,
    })
    assert response.status_code == 409

    class StorageErrorRepository(FakeRepository):
        def create_rule(self, values):
            raise RuntimeError("database unavailable")

    failing = TestClient(
        create_app(StorageErrorRepository(), FakeCatalog(), FakePricing(), FakeSessions()),
        raise_server_exceptions=False,
    )
    response = failing.post("/recommendations/admin/rules", headers={"cookie": "admin-session"}, json={
        "event": "fiesta", "label": "Fiesta", "category_ids": [], "max_products": 2,
    })
    assert response.status_code == 500


def test_rule_body_rejects_an_event_that_normalizes_to_empty():
    response = TestClient(create_app(FakeRepository(), FakeCatalog(), FakePricing(), FakeSessions())).post(
        "/recommendations/admin/rules", headers={"cookie": "admin-session"}, json={
            "event": "   ", "label": "Fiesta", "category_ids": [], "max_products": 2,
        }
    )
    assert response.status_code == 422


def test_recommendations_filter_categories_and_inactive_presentations_and_batch_quotes():
    class CategoryRepository(FakeRepository):
        def find_rule(self, event):
            return {"id": "rule-1", "event": event, "category_ids": ["wanted"], "max_products": 3}

    class ManyProducts:
        def available_products(self):
            products = [{
                "id": "ignored", "nombre": "Wrong category", "category_id": "other", "disponible": True,
                "presentaciones": [{"id": "ignored-p", "tipo": "UNIDAD", "activo": True}],
            }]
            products.extend({
                "id": f"product-{index}", "nombre": f"Name {index}", "category_id": "wanted", "disponible": True,
                "presentaciones": [
                    {"id": f"inactive-{index}", "tipo": "UNIDAD", "activo": False},
                    {"id": f"presentation-{index}", "tipo": "UNIDAD", "activo": True},
                ],
            } for index in range(101))
            return products

    class ManyQuotes:
        def __init__(self): self.batch_sizes = []
        def quotes(self, presentation_ids, cookie):
            self.batch_sizes.append(len(presentation_ids))
            return [{"presentation_id": pid, "configured": True, "final_amount": "1"} for pid in presentation_ids]

    pricing = ManyQuotes()
    client = TestClient(create_app(CategoryRepository(), ManyProducts(), pricing, FakeSessions()))
    response = client.get("/recommendations?event=reunion&budget=10")
    assert response.status_code == 200
    assert pricing.batch_sizes == [100, 1]
    assert response.json()["items"]
