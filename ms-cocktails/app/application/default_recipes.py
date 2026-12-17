DEFAULT_RECIPES = (
    {
        "name": "Caña Sour Sureño",
        "description": "Una versión cítrica y fresca con Caña Sureña.",
        "product_name": "Caña Sureña",
        "ingredients": ["60 ml de Caña Sureña", "30 ml de jugo de limón", "20 ml de jarabe simple", "Hielo", "Rodaja de limón"],
        "preparation": [
            "Agrega la Caña Sureña, el jugo de limón y el jarabe en una coctelera.",
            "Añade hielo y agita durante 12 segundos.",
            "Cuela en un vaso corto con hielo fresco y decora con limón.",
        ],
    },
    {
        "name": "Blue Citrus",
        "description": "Vodka con naranja y limón, servido bien frío.",
        "product_name": "Blue Vodka",
        "ingredients": ["50 ml de Blue Vodka", "100 ml de jugo de naranja", "15 ml de jugo de limón", "Hielo", "Rodaja de naranja"],
        "preparation": [
            "Llena un vaso alto con hielo.",
            "Vierte el Blue Vodka y los jugos de naranja y limón.",
            "Mezcla suavemente y decora con una rodaja de naranja.",
        ],
    },
    {
        "name": "Ron Oro con cítricos",
        "description": "Una mezcla sencilla de ron, limón y soda para compartir.",
        "product_name": "Ron Oro",
        "ingredients": ["50 ml de Ron Oro", "15 ml de jugo de limón", "120 ml de agua con gas", "Hielo", "Gajo de limón"],
        "preparation": [
            "Coloca hielo en un vaso alto.",
            "Añade el Ron Oro y el jugo de limón.",
            "Completa con agua con gas, mezcla y sirve con limón.",
        ],
    },
)


def default_recipes(product_ids: dict[str, str]) -> list[dict]:
    """Build example recipes only when their catalog product is available."""
    return [
        {
            "name": item["name"],
            "description": item["description"],
            "ingredients": item["ingredients"],
            "preparation": item["preparation"],
            "related_product_ids": [product_ids[item["product_name"]]],
            "active": True,
            "created_by": "system-seed",
            "updated_by": "system-seed",
        }
        for item in DEFAULT_RECIPES
        if item["product_name"] in product_ids
    ]
