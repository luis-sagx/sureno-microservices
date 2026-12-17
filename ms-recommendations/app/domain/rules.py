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
    segment: str | None = None

    def __post_init__(self) -> None:
        object.__setattr__(self, "amount", Decimal(str(self.amount)).quantize(Decimal("0.01")))


@dataclass(frozen=True)
class Recommendation:
    items: tuple[RecommendationCandidate, ...]
    total: Decimal
    remaining_budget: Decimal


def build_recommendation(
    candidates: list[RecommendationCandidate],
    rule: RecommendationRule,
    budget: Decimal | float,
    *,
    preferred_category_id: str | None = None,
    presentation_type: str | None = None,
) -> Recommendation:
    """Choose one affordable, purchasable product per prioritized category."""
    budget_amount = Decimal(str(budget)).quantize(Decimal("0.01"))
    selected: list[RecommendationCandidate] = []
    total = Decimal("0.00")
    categories = tuple(dict.fromkeys(rule.category_ids or (item.category_id for item in candidates)))
    prioritized = sorted(categories, key=lambda category_id: category_id != preferred_category_id)
    for category_id in prioritized:
        if len(selected) >= rule.max_products:
            break
        choice = min(
            (
                item
                for item in candidates
                if item.category_id == category_id
                and item.available
                and (item.segment != "B2B" or item.presentation_type == "CAJA")
                and item.amount > 0
                and item.amount + total <= budget_amount
            ),
            key=lambda item: (item.presentation_type != presentation_type, item.amount, item.name.casefold()),
            default=None,
        )
        if choice is not None:
            selected.append(choice)
            total += choice.amount
    return Recommendation(tuple(selected), total, budget_amount - total)
