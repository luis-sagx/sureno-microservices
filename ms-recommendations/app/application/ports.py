from typing import Protocol

from app.domain.rules import RecommendationRule


class RuleRepository(Protocol):
    def list_rules(self, include_inactive: bool = False) -> list[dict]: ...
    def find_rule(self, event: str) -> dict | None: ...
    def create_rule(self, values: dict) -> dict: ...
    def update_rule(self, rule_id: str, values: dict) -> dict | None: ...
    def deactivate_rule(self, rule_id: str) -> dict | None: ...


class CatalogPort(Protocol):
    def available_products(self) -> list[dict]: ...


class PricingPort(Protocol):
    def quotes(self, presentation_ids: list[str], cookie: str | None) -> list[dict]: ...


class SessionPort(Protocol):
    def require_admin(self, cookie: str | None) -> str: ...


def rule_from_record(record: dict) -> RecommendationRule:
    return RecommendationRule(
        event=record["event"],
        category_ids=tuple(record.get("category_ids", [])),
        max_products=record.get("max_products", 3),
    )
