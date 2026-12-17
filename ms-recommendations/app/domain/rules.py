from dataclasses import dataclass
from decimal import Decimal
from typing import Literal


RecommendationStrategy = Literal["ahorro", "variedad"]
MAX_CART_QUANTITY = 99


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
    units_per_presentation: int = 1

    def __post_init__(self) -> None:
        object.__setattr__(self, "amount", Decimal(str(self.amount)).quantize(Decimal("0.01")))


@dataclass(frozen=True)
class RecommendationLine:
    candidate: RecommendationCandidate
    quantity: int = 1

    @property
    def total(self) -> Decimal:
        return self.candidate.amount * self.quantity


@dataclass(frozen=True)
class Recommendation:
    lines: tuple[RecommendationLine, ...]
    total: Decimal
    remaining_budget: Decimal

    @property
    def items(self) -> tuple[RecommendationCandidate, ...]:
        return tuple(line.candidate for line in self.lines)

    @property
    def total_bottles(self) -> int:
        return sum(line.candidate.units_per_presentation * line.quantity for line in self.lines)


@dataclass(frozen=True)
class _Basket:
    lines: tuple[RecommendationLine, ...] = ()
    cost: int = 0
    bottles: int = 0
    products: int = 0
    preferred_category: bool = False
    preferred_presentation: bool = False


def _product_options(
    candidates: list[RecommendationCandidate], target: int, budget: int, presentation_type: str | None
) -> dict[tuple[int, bool], _Basket]:
    """Keep the lowest cost for each bottle count and format match within one product."""
    options = {(0, False): _Basket()}
    for candidate in candidates:
        units = candidate.units_per_presentation
        price = int(candidate.amount * 100)
        new_options = options.copy()
        for (bottles, preferred), basket in options.items():
            if bottles >= target:
                continue
            limit = min(
                MAX_CART_QUANTITY,
                (target - bottles + units - 1) // units,
                (budget - basket.cost) // price,
            )
            matches = preferred or candidate.presentation_type == presentation_type
            for quantity in range(1, limit + 1):
                count = bottles + quantity * units
                cost = basket.cost + price * quantity
                key = count, matches
                saved = new_options.get(key)
                if saved is None or cost < saved.cost:
                    lines = (*basket.lines, RecommendationLine(candidate, quantity))
                    new_options[key] = _Basket(lines, cost, count)
        options = new_options
    del options[(0, False)]
    return options


def _competitive_products(
    products: dict[str, list[RecommendationCandidate]], preferred_category_id: str | None, max_products: int
):
    profiles: dict[tuple, list[tuple]] = {}
    for candidates in products.values():
        matches = candidates[0].category_id == preferred_category_id
        ordered = sorted(candidates, key=lambda item: (item.presentation_type, item.units_per_presentation, item.amount))
        formats = tuple((item.presentation_type, item.units_per_presentation) for item in ordered)
        prices = tuple(item.amount for item in ordered)
        profiles.setdefault((matches, formats), []).append((prices, candidates))

    for (matches, _), group in profiles.items():
        competitive_prices = []
        for prices, candidates in sorted(group, key=lambda pair: sum(pair[0])):
            substitutes = 0
            for alternative in competitive_prices:
                if all(other <= price for other, price in zip(alternative, prices, strict=True)):
                    substitutes += 1
                    if substitutes == max_products:
                        break
            # With this many substitutes, at least one is absent from any basket containing this product.
            if substitutes < max_products:
                competitive_prices.append(prices)
                yield matches, candidates


def _plan_bottles(
    products: dict[str, list[RecommendationCandidate]],
    target: int,
    budget: Decimal,
    max_products: int,
    strategy: RecommendationStrategy,
    preferred_category_id: str | None,
    presentation_type: str | None,
) -> Recommendation:
    def rank(count: int, category_match: bool, presentation_match: bool, products_used: int, cost: int):
        return (
            max(0, target - count),
            max(0, count - target),
            not category_match,
            not presentation_match,
            -products_used if strategy == "variedad" else 0,
            cost,
        )

    best = _Basket()
    best_rank = rank(0, False, False, 0, 0)
    states = {(0, 0, False, False): best}
    budget_cents = int(budget * 100)
    for product_matches, candidates in _competitive_products(products, preferred_category_id, max_products):
        options = sorted(_product_options(candidates, target, budget_cents, presentation_type).items())
        next_states = states.copy()
        for basket in states.values():
            if basket.products >= max_products:
                continue
            category_match = basket.preferred_category or product_matches
            products_used = basket.products + 1
            for (bottles, presentation_match), option in options:
                count = basket.bottles + bottles
                if best.bottles >= target and count > best.bottles:
                    break
                cost = basket.cost + option.cost
                if cost > budget_cents:
                    continue
                matches = basket.preferred_presentation or presentation_match
                key = count, products_used, category_match, matches
                saved = next_states.get(key)
                improves_state = count < target and (saved is None or cost < saved.cost)
                if count >= min(best.bottles, target):
                    candidate_rank = rank(count, category_match, matches, products_used, cost)
                    improves_best = candidate_rank < best_rank
                else:
                    improves_best = False
                if not improves_state and not improves_best:
                    continue
                combined = _Basket((*basket.lines, *option.lines), cost, count, products_used, category_match, matches)
                if improves_best:
                    best, best_rank = combined, candidate_rank
                # Completed baskets cannot improve without adding surplus bottles.
                if improves_state:
                    next_states[key] = combined
        states = next_states
    total = Decimal(best.cost).scaleb(-2)
    return Recommendation(best.lines, total, budget - total)


def build_recommendation(
    candidates: list[RecommendationCandidate],
    rule: RecommendationRule,
    budget: Decimal | float,
    *,
    preferred_category_id: str | None = None,
    presentation_type: str | None = None,
    target_bottles: int | None = None,
    strategy: RecommendationStrategy = "ahorro",
) -> Recommendation:
    """Choose an affordable basket, with quantity planning when a bottle target is supplied."""
    budget_amount = Decimal(str(budget)).quantize(Decimal("0.01"))
    categories = tuple(dict.fromkeys(rule.category_ids or (item.category_id for item in candidates)))
    eligible = [
        item for item in candidates
        if item.category_id in categories
        and item.available
        and (item.segment != "B2B" or item.presentation_type == "CAJA")
        and 0 < item.amount <= budget_amount
        and item.units_per_presentation > 0
    ]
    if target_bottles is not None:
        products: dict[str, list[RecommendationCandidate]] = {}
        for item in sorted(eligible, key=lambda item: (item.name.casefold(), item.presentation_id)):
            products.setdefault(item.product_id, []).append(item)
        return _plan_bottles(
            products, target_bottles, budget_amount, rule.max_products, strategy, preferred_category_id, presentation_type
        )

    selected: list[RecommendationLine] = []
    total = Decimal("0.00")
    prioritized = sorted(categories, key=lambda category_id: category_id != preferred_category_id)
    for category_id in prioritized:
        if len(selected) >= rule.max_products:
            break
        choice = min(
            (
                item
                for item in eligible
                if item.category_id == category_id
                and item.amount + total <= budget_amount
            ),
            key=lambda item: (item.presentation_type != presentation_type, item.amount, item.name.casefold()),
            default=None,
        )
        if choice is not None:
            selected.append(RecommendationLine(choice))
            total += choice.amount
    return Recommendation(tuple(selected), total, budget_amount - total)
