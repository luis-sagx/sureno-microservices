from typing import Annotated

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from app.application.ports import FAQRepository, SessionPort
from app.domain.faq import match_faq
from app.infrastructure.http_clients import SessionHttpClient
from app.infrastructure.mongo import MongoFAQRepository


class FAQBody(BaseModel):
    question: str = Field(min_length=4, max_length=300)
    answer: str = Field(min_length=2, max_length=1500)
    keywords: list[str] = Field(default_factory=list, max_length=30)
    category: str = Field(default="general", min_length=2, max_length=60)


class ChatQuestion(BaseModel):
    question: str = Field(min_length=2, max_length=500)


def create_app(repository: FAQRepository | None = None, sessions: SessionPort | None = None) -> FastAPI:
    faqs = repository or MongoFAQRepository()
    session_client = sessions or SessionHttpClient()
    app = FastAPI(title="Sureño MS07 FAQ Chatbot", version="1.0.0")

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "ms-chatbot"}

    @app.get("/chatbot/faqs")
    def list_faqs() -> list[dict]:
        return faqs.list_faqs()

    @app.post("/chatbot/query")
    def ask(body: ChatQuestion) -> dict:
        result = match_faq(body.question, faqs.find_active_entries())
        if result is None:
            return {
                "matched": False,
                "answer": "No encontré una respuesta exacta. Puedes probar con registro, compras, pedidos, precios, recomendaciones o cócteles, o escribir tu pregunta con otras palabras.",
                "faq_id": None,
            }
        return {"matched": True, "answer": result.answer, "faq_id": result.id, "question": result.question}

    @app.get("/chatbot/admin/faqs")
    def list_admin_faqs(cookie: Annotated[str | None, Header(alias="cookie")] = None) -> list[dict]:
        session_client.require_admin(cookie)
        return faqs.list_faqs(include_inactive=True)

    @app.post("/chatbot/admin/faqs", status_code=201)
    def create_faq(body: FAQBody, cookie: Annotated[str | None, Header(alias="cookie")] = None) -> dict:
        actor = session_client.require_admin(cookie)
        return faqs.create_faq({
            **body.model_dump(),
            "question": body.question.strip(),
            "answer": body.answer.strip(),
            "keywords": list(dict.fromkeys(keyword.strip() for keyword in body.keywords if keyword.strip())),
            "created_by": actor,
            "updated_by": actor,
        })

    @app.patch("/chatbot/admin/faqs/{faq_id}")
    def update_faq(faq_id: str, body: FAQBody, cookie: Annotated[str | None, Header(alias="cookie")] = None) -> dict:
        actor = session_client.require_admin(cookie)
        item = faqs.update_faq(faq_id, {
            **body.model_dump(),
            "question": body.question.strip(),
            "answer": body.answer.strip(),
            "keywords": list(dict.fromkeys(keyword.strip() for keyword in body.keywords if keyword.strip())),
            "updated_by": actor,
        })
        if not item:
            raise HTTPException(status_code=404, detail="No se encontró la pregunta frecuente.")
        return item

    @app.patch("/chatbot/admin/faqs/{faq_id}/active")
    def set_faq_active(
        faq_id: str,
        active: bool,
        cookie: Annotated[str | None, Header(alias="cookie")] = None,
    ) -> dict:
        actor = session_client.require_admin(cookie)
        item = faqs.update_faq(faq_id, {"active": active, "updated_by": actor})
        if not item:
            raise HTTPException(status_code=404, detail="No se encontró la pregunta frecuente.")
        return item

    return app


app = create_app()
