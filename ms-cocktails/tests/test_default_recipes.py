from app.application.default_recipes import default_recipes


def test_default_recipes_link_real_catalog_products_and_include_complete_instructions():
    recipes = default_recipes({
        "Caña Sureña": "product-cana",
        "Blue Vodka": "product-vodka",
        "Ron Oro": "product-ron",
    })

    assert [recipe["name"] for recipe in recipes] == [
        "Caña Sour Sureño",
        "Blue Citrus",
        "Ron Oro con cítricos",
    ]
    assert all(recipe["ingredients"] and recipe["preparation"] for recipe in recipes)
    assert recipes[0]["related_product_ids"] == ["product-cana"]
    assert all(len(recipe["preparation"]) >= 5 for recipe in recipes[1:])


def test_default_recipes_skips_products_missing_from_catalog():
    recipes = default_recipes({"Caña Sureña": "product-cana"})

    assert [recipe["name"] for recipe in recipes] == ["Caña Sour Sureño"]
