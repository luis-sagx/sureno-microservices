from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.domain.faq import FAQEntry
from app.main import create_app


class FakeRepository:
    def __init__(self):
        self.created = None

    def list_faqs(self, include_inactive=False):
        return []

    def find_active_entries(self):
        return [FAQEntry("faq-1", "¿Cómo compro al por mayor?", "Solicita una cuenta B2B.", ("negocio", "cajas"), True)]

    def create_faq(self, values):
        self.created = values
        return {"id": "faq-2", **values}

    def update_faq(self, faq_id, values):
        return {"id": faq_id, **values}


class FakeSessions:
    def require_admin(self, cookie):
        if cookie != "admin-session":
            raise HTTPException(status_code=401, detail="Debes iniciar sesión.")
        return "admin-1"


def test_chatbot_matches_faq_and_returns_preconfigured_answer():
    client = TestClient(create_app(FakeRepository(), FakeSessions()))

    response = client.post("/chatbot/query", json={"question": "¿Cómo compro cajas para mi negocio?"})

    assert response.status_code == 200
    assert response.json()["matched"] is True
    assert response.json()["answer"] == "Solicita una cuenta B2B."


def test_unmatched_chatbot_query_returns_fallback():
    client = TestClient(create_app(FakeRepository(), FakeSessions()))

    response = client.post("/chatbot/query", json={"question": "¿Cuál es su horario de atención?"})

    assert response.status_code == 200
    assert response.json()["matched"] is False
    assert response.json()["faq_id"] is None
    assert "registro, compras, pedidos, precios" in response.json()["answer"]


def test_health_faq_listing_and_admin_crud_routes():
    repository = FakeRepository()
    client = TestClient(create_app(repository, FakeSessions()))
    headers = {"cookie": "admin-session"}
    assert client.get("/health").json()["service"] == "ms-chatbot"
    assert client.get("/chatbot/faqs").json() == []
    assert client.get("/chatbot/admin/faqs", headers=headers).status_code == 200
    body = {"question": "  ¿Cómo compro?  ", "answer": "  En catálogo.  ",
            "keywords": [" compra ", "compra", " "], "category": "compras"}
    created = client.post("/chatbot/admin/faqs", headers=headers, json=body)
    assert created.status_code == 201
    assert repository.created["question"] == "¿Cómo compro?"
    assert repository.created["keywords"] == ["compra"]
    assert repository.created["created_by"] == "admin-1"
    updated = client.patch("/chatbot/admin/faqs/faq-1", headers=headers, json=body)
    assert updated.status_code == 200
    assert updated.json()["updated_by"] == "admin-1"
    assert client.patch("/chatbot/admin/faqs/faq-1/active?active=false", headers=headers).json()["active"] is False


def test_missing_faq_update_and_activation_return_404():
    class MissingRepository(FakeRepository):
        def update_faq(self, faq_id, values): return None

    client = TestClient(create_app(MissingRepository(), FakeSessions()))
    headers = {"cookie": "admin-session"}
    body = {"question": "Pregunta frecuente", "answer": "Respuesta", "keywords": [], "category": "general"}
    assert client.patch("/chatbot/admin/faqs/no-such-id", headers=headers, json=body).status_code == 404
    assert client.patch("/chatbot/admin/faqs/no-such-id/active?active=true", headers=headers).status_code == 404
