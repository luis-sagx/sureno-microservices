from decimal import Decimal
from typing import Annotated

from fastapi import FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

from app.application.ports import CatalogPort, PricingPort, RuleRepository, rule_from_record
from app.domain.rules import RecommendationCandidate, build_recommendation
from app.infrastructure.http_clients import CatalogHttpClient, PricingHttpClient, SessionHttpClient
from app.infrastructure.mongo import MongoRuleRepository


class RecommendationRuleBody(BaseModel):
    event: str = Field(min_length=2, max_length=80)
    label: str = Field(min_length=2, max_length=100)
    category_ids: list[str] = Field(default_factory=list, max_length=12)
    max_products: int = Field(default=3, ge=1, le=8)
    active: bool | None = None

    @field_validator("event")
    @classmethod
    def normalize_event(cls, value: str) -> str:
        normalized = " ".join(value.casefold().split())
        if not normalized:
            raise ValueError("El evento es obligatorio.")
        return normalized


def create_app(
    repository: RuleRepository | None = None,
    catalog: CatalogPort | None = None,
    pricing: PricingPort | None = None,
    sessions: SessionHttpClient | None = None,
) -> FastAPI:
    rules = repository or MongoRuleRepository()
    catalog_client = catalog or CatalogHttpClient()
    pricing_client = pricing or PricingHttpClient()
    session_client = sessions or SessionHttpClient()
    app = FastAPI(title="Sureño MS05 Recommendations", version="1.0.0")

    @app.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok", "service": "ms-recommendations"}

    @app.get("/recommendations/events")
    def list_events() -> list[dict]:
        return [{"event": item["event"], "label": item.get("label", item["event"])} for item in rules.list_rules()]

    @app.get("/recommendations")
    def recommend(
        event: Annotated[str, Query(min_length=2, max_length=80)],
        budget: Annotated[Decimal, Query(gt=0, max_digits=10, decimal_places=2)],
        cookie: Annotated[str | None, Header(alias="cookie")] = None,
    ) -> dict:
        rule_record = rules.find_rule(event)
        if not rule_record:
            raise HTTPException(status_code=404, detail="No hay reglas para ese tipo de evento.")
        rule = rule_from_record(rule_record)
        products = catalog_client.available_products()
        presentation_to_product: dict[str, tuple[dict, dict]] = {}
        for product in products:
            if rule.category_ids and product.get("category_id") not in rule.category_ids:
                continue
            for presentation in product.get("presentaciones", []):
                if presentation.get("activo", True):
                    presentation_to_product[presentation["id"]] = (product, presentation)
        presentation_ids = list(presentation_to_product)
        quotes = [
            quote
            for offset in range(0, len(presentation_ids), 100)
            for quote in pricing_client.quotes(presentation_ids[offset : offset + 100], cookie)
        ]
        candidates = []
        for quote in quotes:
            mapped = presentation_to_product.get(quote.get("presentation_id"))
            if not mapped or not quote.get("configured") or quote.get("final_amount") is None:
                continue
            product, presentation = mapped
            candidates.append(
                RecommendationCandidate(
                    product_id=product["id"],
                    name=product["nombre"],
                    category_id=product["category_id"],
                    presentation_id=presentation["id"],
                    presentation_type=presentation["tipo"],
                    amount=Decimal(str(quote["final_amount"])),
                    available=bool(product.get("disponible")),
                )
            )
        result = build_recommendation(candidates, rule, budget)
        return {
            "event": rule.event,
            "budget": f"{budget:.2f}",
            "items": [
                {
                    "product_id": item.product_id,
                    "name": item.name,
                    "category_id": item.category_id,
                    "presentation_id": item.presentation_id,
                    "presentation_type": item.presentation_type,
                    "amount": f"{item.amount:.2f}",
                    "reason": f"Producto relacionado con {rule.event} dentro de tu presupuesto.",
                }
                for item in result.items
            ],
            "total": f"{result.total:.2f}",
            "remaining_budget": f"{result.remaining_budget:.2f}",
            "message": None if result.items else "No encontramos productos dentro de ese presupuesto. Prueba con otro monto o evento.",
        }

    @app.get("/recommendations/admin/rules")
    def list_rules(cookie: Annotated[str | None, Header(alias="cookie")] = None) -> list[dict]:
        session_client.require_admin(cookie)
        return rules.list_rules(include_inactive=True)

    @app.post("/recommendations/admin/rules", status_code=201)
    def create_rule(body: RecommendationRuleBody, cookie: Annotated[str | None, Header(alias="cookie")] = None) -> dict:
        actor = session_client.require_admin(cookie)
        try:
            return rules.create_rule({**body.model_dump(exclude_none=True), "event": body.event.casefold(), "created_by": actor, "updated_by": actor})
        except Exception as error:
            if error.__class__.__name__ in {"DuplicateKeyError", "BulkWriteError"}:
                raise HTTPException(status_code=409, detail="Ya existe una regla para ese evento.") from error
            raise

    @app.patch("/recommendations/admin/rules/{rule_id}")
    def update_rule(rule_id: str, body: RecommendationRuleBody, cookie: Annotated[str | None, Header(alias="cookie")] = None) -> dict:
        actor = session_client.require_admin(cookie)
        record = rules.update_rule(rule_id, {**body.model_dump(exclude_none=True), "event": body.event.casefold(), "updated_by": actor})
        if not record:
            raise HTTPException(status_code=404, detail="No se encontró la regla.")
        return record

    @app.delete("/recommendations/admin/rules/{rule_id}")
    def deactivate_rule(rule_id: str, cookie: Annotated[str | None, Header(alias="cookie")] = None) -> dict:
        actor = session_client.require_admin(cookie)
        record = rules.update_rule(rule_id, {"active": False, "updated_by": actor})
        if not record:
            raise HTTPException(status_code=404, detail="No se encontró la regla.")
        return record

    return app


app = create_app()
