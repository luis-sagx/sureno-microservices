from app.domain.faq import FAQEntry, match_faq
from app.infrastructure.mongo import DEFAULT_FAQS


def test_match_faq_normalizes_accents_and_uses_configured_synonyms():
    entries = [
        FAQEntry(
            id="faq-1",
            question="¿Cómo compro al por mayor?",
            answer="Solicita una cuenta comercial para revisión.",
            keywords=("mayorista", "negocio", "cajas"),
            active=True,
        )
    ]

    result = match_faq("Como compro cajas para mi negocio", entries)

    assert result is not None
    assert result.id == "faq-1"


def test_match_faq_returns_no_result_below_the_match_threshold():
    entries = [
        FAQEntry("faq-1", "¿Cómo compro al por mayor?", "Respuesta", ("mayorista",), True)
    ]

    assert match_faq("¿Cuál es el horario de atención?", entries) is None
    assert match_faq("¿Qué?", entries) is None


def test_match_faq_accepts_a_conversational_paraphrase_with_related_concepts():
    entries = [
        FAQEntry(
            id="b2b",
            question="¿Cómo solicito una cuenta comercial B2B?",
            answer="Solicita una cuenta B2B.",
            keywords=("mayorista", "negocio", "cajas", "por mayor"),
            active=True,
        ),
        FAQEntry(
            id="age",
            question="¿Por qué debo verificar mi identidad?",
            answer="Debes ser mayor de edad.",
            keywords=("cedula", "edad", "verificacion"),
            active=True,
        ),
    ]

    result = match_faq(
        "Tengo una tienda y quiero comprar por volumen, ¿cómo me registro?",
        entries,
    )

    assert result is not None
    assert result.id == "b2b"


def test_match_faq_understands_alternate_words_for_stock_and_availability():
    entries = [
        FAQEntry(
            id="stock",
            question="¿La disponibilidad del catálogo garantiza existencias?",
            answer="Sureño confirma las existencias antes del pedido.",
            keywords=("stock", "agotado", "disponible"),
            active=True,
        )
    ]

    result = match_faq("¿Tienen inventario o ya se terminó?", entries)

    assert result is not None
    assert result.id == "stock"


def test_match_faq_resolves_a_short_registration_keyword():
    entries = [
        FAQEntry(
            id="b2b",
            question="¿Cómo solicito una cuenta comercial B2B?",
            answer="Registra la solicitud con los datos de tu negocio.",
            keywords=("mayorista", "negocio", "cajas"),
            active=True,
        ),
        FAQEntry(
            id="registration",
            question="¿Cómo creo una cuenta de cliente?",
            answer="Entra en Crear cuenta y elige tu tipo de perfil.",
            keywords=("registro", "registrarme", "crear cuenta", "donde"),
            active=True,
        ),
        FAQEntry(
            id="age",
            question="¿Por qué debo verificar mi identidad?",
            answer="Debes verificar tu edad.",
            keywords=("cedula", "edad", "verificacion"),
            active=True,
        ),
    ]

    result = match_faq("¿Cómo me registro?", entries)

    assert result is not None
    assert result.id == "registration"


def test_match_faq_understands_short_recommendation_and_cocktail_queries():
    entries = [
        FAQEntry(
            id="recommendations",
            question="¿Cómo funcionan las recomendaciones?",
            answer="Elige un evento y presupuesto para ver sugerencias.",
            keywords=("recomendación", "evento", "presupuesto", "sugerencias"),
            active=True,
        ),
        FAQEntry(
            id="cocktails",
            question="¿Dónde encuentro recetas de cócteles?",
            answer="Abre la sección Cócteles para consultar las recetas.",
            keywords=("receta", "coctel", "ingredientes", "preparación"),
            active=True,
        ),
    ]

    recommendation = match_faq("recomendaciones", entries)
    cocktail = match_faq("recetas", entries)

    assert recommendation is not None
    assert recommendation.id == "recommendations"
    assert cocktail is not None
    assert cocktail.id == "cocktails"


def test_match_faq_ignores_inactive_entries_and_resolves_unique_keyword_matches():
    inactive = FAQEntry("inactive", "Registro", "No", ("registro",), False)
    active = FAQEntry("active", "¿Cómo crear una cuenta?", "Sí", ("registro",), True)
    assert match_faq("registro", [inactive, active]) == active
    assert match_faq("registro", [inactive]) is None


def test_seeded_faqs_cover_common_short_queries_with_actionable_answers():
    entries = [
        FAQEntry(
            id=faq["slug"],
            question=faq["question"],
            answer=faq["answer"],
            keywords=tuple(faq["keywords"]),
            active=True,
        )
        for faq in DEFAULT_FAQS
    ]

    cases = {
        "¿Cómo me registro?": "registro-general",
        "¿Cómo hago un pedido?": "comprar-paso-a-paso",
        "¿Dónde veo el estado de mi pedido?": "seguimiento-pedidos",
        "precios": "consultar-precios",
        "recomendaciones": "usar-recomendaciones",
        "recetas": "consultar-cocteles",
    }

    for question, expected_id in cases.items():
        result = match_faq(question, entries)
        assert result is not None, f"No FAQ matched for {question!r}"
        assert result.id == expected_id

    registration = next(faq for faq in DEFAULT_FAQS if faq["slug"] == "registro-general")
    assert "/registro" in registration["answer"]
    assert "Regístrate aquí" in registration["answer"]
