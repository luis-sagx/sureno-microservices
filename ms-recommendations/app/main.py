from decimal import Decimal
from typing import Annotated, Literal

from fastapi import FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field, field_validator

from app.application.ports import CatalogPort, PricingPort, RuleRepository, rule_from_record
from app.domain.rules import Recommendation, RecommendationCandidate, RecommendationStrategy, build_recommendation
from app.infrastructure.http_clients import CatalogHttpClient, PricingHttpClient, SessionHttpClient
from app.infrastructure.mongo import MongoRuleRepository


PresentationType = Literal["UNIDAD", "CAJA"]
PRESENTATION_LABELS = {"UNIDAD": "unidad", "CAJA": "caja"}


def describe_item(
    item: RecommendationCandidate,
    preferred_category_id: str | None,
    presentation_type: PresentationType | None,
) -> str:
    reason = "Disponible dentro de tu presupuesto para este evento."
    if item.category_id == preferred_category_id:
        reason += " Es de tu categoría preferida."
    if presentation_type and item.presentation_type == presentation_type:
        reason += f" Disponible por {PRESENTATION_LABELS[presentation_type]}, como prefieres."
    return reason


def describe_order(
    result: Recommendation,
    event_label: str,
    preferred_category_id: str | None,
    presentation_type: PresentationType | None,
    target_bottles: int | None,
    strategy: RecommendationStrategy,
) -> dict[str, str] | None:
    items = result.items
    if not items:
        return None
    reason = f"Productos disponibles para {event_label} dentro de tu presupuesto."
    if target_bottles is not None:
        count = result.total_bottles
        if count < target_bottles:
            reason += f" Con este presupuesto la mejor opción cubre {count} de {target_bottles} botellas."
        elif count > target_bottles:
            reason += f" Incluye {count} botellas para una meta de {target_bottles} por las presentaciones disponibles."
        else:
            label = "botella" if target_bottles == 1 else "botellas"
            reason += f" Alcanza tu meta de {target_bottles} {label}."
        if strategy == "variedad" and len({item.product_id for item in items}) > 1:
            reason += " Combina distintos productos dentro de tu presupuesto."
    missing_preference = False
    if preferred_category_id:
        if any(item.category_id == preferred_category_id for item in items):
            reason += " Incluye tu categoría preferida."
        else:
            missing_preference = True
    if presentation_type:
        matches = sum(item.presentation_type == presentation_type for item in items)
        if matches:
            reason += f" Incluye opciones por {PRESENTATION_LABELS[presentation_type]}, como prefieres."
        missing_preference = missing_preference or matches < len(items)
    if missing_preference:
        reason += " Incluye alternativas disponibles donde no se pudo aplicar una preferencia."
    return {"title": "Mejor pedido para tu evento", "reason": reason}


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
        preferred_category_id: Annotated[str | None, Query(min_length=1, max_length=100)] = None,
        presentation_type: PresentationType | None = None,
        target_bottles: Annotated[int | None, Query(ge=1, le=99)] = None,
        strategy: RecommendationStrategy = "ahorro",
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
                    segment=quote.get("segmento"),
                    units_per_presentation=presentation.get("unidades_por_presentacion", 1),
                )
            )
        result = build_recommendation(
            candidates,
            rule,
            budget,
            preferred_category_id=preferred_category_id,
            presentation_type=presentation_type,
            target_bottles=target_bottles,
            strategy=strategy,
        )
        return {
            "event": rule.event,
            "budget": f"{budget:.2f}",
            "items": [
                {
                    "product_id": line.candidate.product_id,
                    "name": line.candidate.name,
                    "category_id": line.candidate.category_id,
                    "presentation_id": line.candidate.presentation_id,
                    "presentation_type": line.candidate.presentation_type,
                    "amount": f"{line.candidate.amount:.2f}",
                    "quantity": line.quantity,
                    "units_per_presentation": line.candidate.units_per_presentation,
                    "line_total": f"{line.total:.2f}",
                    "reason": describe_item(line.candidate, preferred_category_id, presentation_type),
                }
                for line in result.lines
            ],
            "total": f"{result.total:.2f}",
            "remaining_budget": f"{result.remaining_budget:.2f}",
            "target_bottles": target_bottles,
            "total_bottles": result.total_bottles,
            "strategy": strategy if target_bottles is not None else None,
            "best_order": describe_order(
                result, rule_record.get("label", rule.event), preferred_category_id, presentation_type,
                target_bottles, strategy,
            ),
            "message": None if result.lines else "No encontramos productos dentro de ese presupuesto. Prueba con otro monto o evento.",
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
