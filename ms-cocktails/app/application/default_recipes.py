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
        "previous_preparation": [
            "Llena un vaso alto con hielo.",
            "Vierte el Blue Vodka y los jugos de naranja y limón.",
            "Mezcla suavemente y decora con una rodaja de naranja.",
        ],
        "preparation": [
            "Enfría un vaso alto en la nevera durante unos minutos.",
            "Mide los jugos de naranja y limón por separado y retira las semillas si los acabas de exprimir.",
            "Llena el vaso con hielo hasta tres cuartos de su capacidad.",
            "Vierte los 50 ml de Blue Vodka sobre el hielo y añade el jugo de naranja.",
            "Agrega el jugo de limón y remueve suavemente con una cuchara larga desde el fondo.",
            "Coloca la rodaja de naranja en el borde del vaso y sirve de inmediato.",
        ],
    },
    {
        "name": "Ron Oro con cítricos",
        "description": "Una mezcla sencilla de ron, limón y soda para compartir.",
        "product_name": "Ron Oro",
        "ingredients": ["50 ml de Ron Oro", "15 ml de jugo de limón", "120 ml de agua con gas", "Hielo", "Gajo de limón"],
        "previous_preparation": [
            "Coloca hielo en un vaso alto.",
            "Añade el Ron Oro y el jugo de limón.",
            "Completa con agua con gas, mezcla y sirve con limón.",
        ],
        "preparation": [
            "Enfría un vaso alto y mantén el agua con gas en la nevera hasta que la necesites.",
            "Corta un gajo de limón para decorar y mide 15 ml de jugo sin semillas.",
            "Llena el vaso con hielo y vierte los 50 ml de Ron Oro.",
            "Añade el jugo de limón y remueve con una cuchara para repartirlo.",
            "Vierte el agua con gas despacio por la pared del vaso y mezcla una sola vez.",
            "Coloca el gajo de limón en el borde del vaso y sirve mientras conserva las burbujas.",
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
