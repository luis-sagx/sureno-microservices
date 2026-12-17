from dataclasses import dataclass
from decimal import Decimal


@dataclass(frozen=True)
class RecommendationRule:
    event: str
    category_ids: tuple[str, ...]
    max_products: int = 3


@dataclass(frozen=True)
class RecommendationCandidate:
    product_id: str
    name: str
    category_id: str
    presentation_id: str
    presentation_type: str
    amount: Decimal
    available: bool

    def __post_init__(self) -> None:
        object.__setattr__(self, "amount", Decimal(str(self.amount)).quantize(Decimal("0.01")))


@dataclass(frozen=True)
class Recommendation:
    items: tuple[RecommendationCandidate, ...]
    total: Decimal
    remaining_budget: Decimal


def build_recommendation(
    candidates: list[RecommendationCandidate], rule: RecommendationRule, budget: Decimal | float
) -> Recommendation:
    """Choose one affordable available product per prioritized category."""
    budget_amount = Decimal(str(budget)).quantize(Decimal("0.01"))
    selected: list[RecommendationCandidate] = []
    total = Decimal("0.00")
    categories = rule.category_ids or tuple(dict.fromkeys(item.category_id for item in candidates))
    for category_id in categories:
        if len(selected) >= rule.max_products:
            break
        options = sorted(
            (
                item
                for item in candidates
                if item.category_id == category_id
                and item.available
                and item.amount > 0
                and item.amount + total <= budget_amount
            ),
            key=lambda item: (item.amount, item.name.casefold()),
        )
        if options:
            selected.append(options[0])
            total += options[0].amount
    return Recommendation(tuple(selected), total, budget_amount - total)
