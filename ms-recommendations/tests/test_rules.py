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
