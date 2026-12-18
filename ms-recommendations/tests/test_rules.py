from app.domain.rules import RecommendationCandidate, RecommendationRule, build_recommendation


def test_build_recommendation_respects_event_categories_budget_and_availability():
    rule = RecommendationRule(
        event="reunion",
        category_ids=("spirits", "mixers"),
        max_products=3,
    )
    candidates = [
        RecommendationCandidate("a", "Ron", "spirits", "case-a", "CAJA", 24.0, True),
        RecommendationCandidate("b", "Gin", "spirits", "case-b", "CAJA", 31.0, True),
        RecommendationCandidate("c", "Agua", "mixers", "case-c", "CAJA", 12.0, True),
        RecommendationCandidate("d", "Unavailable", "spirits", "case-d", "CAJA", 4.0, False),
        RecommendationCandidate("e", "Other", "other", "case-e", "CAJA", 5.0, True),
    ]

    result = build_recommendation(candidates, rule, budget=40.0)

    assert [item.product_id for item in result.items] == ["a", "c"]
    assert result.total == 36.0
    assert result.remaining_budget == 4.0


def test_build_recommendation_returns_empty_when_no_candidate_fits():
    rule = RecommendationRule(event="reunion", category_ids=("spirits",), max_products=3)
    candidates = [RecommendationCandidate("a", "Ron", "spirits", "case-a", "CAJA", 30.0, True)]

    result = build_recommendation(candidates, rule, budget=10.0)

    assert result.items == ()
    assert result.total == 0


def test_build_recommendation_stops_after_the_maximum_number_of_products():
    rule = RecommendationRule(event="fiesta", category_ids=("one", "two"), max_products=1)
    candidates = [
        RecommendationCandidate("a", "A", "one", "p1", "UNIDAD", 1, True),
        RecommendationCandidate("b", "B", "two", "p2", "UNIDAD", 1, True),
    ]

    result = build_recommendation(candidates, rule, budget=10)

    assert [item.product_id for item in result.items] == ["a"]


def test_preferences_prioritize_category_and_outrank_cheaper_presentation():
    rule = RecommendationRule("fiesta", ("spirits", "mixers"), max_products=2)
    candidates = [
        RecommendationCandidate("a", "Ron", "spirits", "unit-a", "UNIDAD", 4, True),
        RecommendationCandidate("b", "Agua", "mixers", "unit-b", "UNIDAD", 2, True),
        RecommendationCandidate("b", "Agua", "mixers", "case-b", "CAJA", 8, True),
    ]

    result = build_recommendation(
        candidates, rule, 12, preferred_category_id="mixers", presentation_type="CAJA"
    )

    assert [item.presentation_id for item in result.items] == ["case-b", "unit-a"]
    assert result.total == 12


def test_preferences_fall_back_inside_event_budget_and_availability_limits():
    rule = RecommendationRule("fiesta", ("spirits",))
    candidates = [
        RecommendationCandidate("a", "Ron", "spirits", "unit-a", "UNIDAD", 4, True),
        RecommendationCandidate("a", "Ron", "spirits", "case-a", "CAJA", 20, True),
        RecommendationCandidate("b", "Gin", "spirits", "case-b", "CAJA", 5, False),
        RecommendationCandidate("c", "Agua", "mixers", "case-c", "CAJA", 5, True),
    ]

    result = build_recommendation(
        candidates, rule, 10, preferred_category_id="mixers", presentation_type="CAJA"
    )

    assert [item.presentation_id for item in result.items] == ["unit-a"]
    assert result.remaining_budget == 6


def test_bottle_target_optimizes_past_the_cheapest_initial_presentation():
    rule = RecommendationRule("fiesta", ("ron",))
    candidates = [
        RecommendationCandidate("a", "Ron", "ron", "unit-a", "UNIDAD", 4.25, True),
        RecommendationCandidate("a", "Ron", "ron", "case-a", "CAJA", 15.01, True, units_per_presentation=6),
    ]

    result = build_recommendation(candidates, rule, 16, target_bottles=6)

    assert [(line.candidate.presentation_id, line.quantity) for line in result.lines] == [("case-a", 1)]
    assert str(result.total) == "15.01"
    assert str(result.remaining_budget) == "0.99"
    assert result.total_bottles == 6


def test_strategy_changes_the_basket_while_respecting_budget_and_target():
    rule = RecommendationRule("fiesta", ("licores",))
    candidates = [
        RecommendationCandidate("a", "Ron", "licores", "unit-a", "UNIDAD", 4, True),
        RecommendationCandidate("b", "Vodka", "licores", "unit-b", "UNIDAD", 6, True),
    ]

    savings = build_recommendation(candidates, rule, 15, target_bottles=3, strategy="ahorro")
    variety = build_recommendation(candidates, rule, 15, target_bottles=3, strategy="variedad")

    assert [(line.candidate.presentation_id, line.quantity) for line in savings.lines] == [("unit-a", 3)]
    assert [(line.candidate.presentation_id, line.quantity) for line in variety.lines] == [
        ("unit-a", 2), ("unit-b", 1),
    ]
    assert savings.total == 12
    assert variety.total == 14


def test_plan_can_combine_a_case_and_loose_bottle_of_the_same_product():
    rule = RecommendationRule("fiesta", ("ron",), max_products=1)
    candidates = [
        RecommendationCandidate("a", "Ron", "ron", "unit-a", "UNIDAD", 4, True),
        RecommendationCandidate("a", "Ron", "ron", "case-a", "CAJA", 15, True, units_per_presentation=6),
    ]

    result = build_recommendation(candidates, rule, 20, target_bottles=7)

    assert [(line.candidate.presentation_id, line.quantity) for line in result.lines] == [("case-a", 1), ("unit-a", 1)]
    assert result.total_bottles == 7
    assert result.total == 19


def test_target_reaches_best_affordable_count_before_soft_preferences():
    rule = RecommendationRule("fiesta", ("ron", "vodka"), max_products=1)
    candidates = [
        RecommendationCandidate("a", "Ron", "ron", "case-a", "CAJA", 15, True, units_per_presentation=6),
        RecommendationCandidate("b", "Vodka", "vodka", "unit-b", "UNIDAD", 4, True),
        RecommendationCandidate("c", "Barato", "ron", "unit-c", "UNIDAD", 1, False),
    ]

    result = build_recommendation(
        candidates, rule, 12, target_bottles=6, preferred_category_id="ron", presentation_type="CAJA"
    )

    assert [(line.candidate.presentation_id, line.quantity) for line in result.lines] == [("unit-b", 3)]
    assert result.total_bottles == 3
    assert result.total == 12


def test_target_honors_viable_preferences_before_choosing_a_cheaper_basket():
    rule = RecommendationRule("fiesta", ("ron", "vodka"), max_products=1)
    candidates = [
        RecommendationCandidate("a", "Ron", "ron", "unit-a", "UNIDAD", 4, True),
        RecommendationCandidate("b", "Vodka", "vodka", "case-b", "CAJA", 10, True, units_per_presentation=3),
        RecommendationCandidate("b", "Vodka", "vodka", "unit-b", "UNIDAD", 2, True),
    ]

    result = build_recommendation(
        candidates, rule, 15, target_bottles=3, preferred_category_id="vodka", presentation_type="CAJA"
    )

    assert [(line.candidate.presentation_id, line.quantity) for line in result.lines] == [("case-b", 1)]
    assert result.total == 10
