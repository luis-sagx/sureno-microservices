import pytest

from app.domain.recipes import RecipeInput, RecipeValidationError, validate_recipe


def test_recipe_requires_name_ingredients_steps_and_related_products():
    recipe = validate_recipe(
        RecipeInput(
            name="Mojito Sureño",
            ingredients=("50 ml ron", "menta"),
            preparation=("Machacar la menta", "Agregar hielo"),
            related_product_ids=("product-1",),
        )
    )

    assert recipe.name == "Mojito Sureño"
    assert recipe.active is True


def test_recipe_rejects_missing_related_products():
    with pytest.raises(RecipeValidationError, match="producto relacionado"):
        validate_recipe(
            RecipeInput(
                name="Mojito Sureño",
                ingredients=("50 ml ron",),
                preparation=("Agregar hielo",),
                related_product_ids=(),
            )
        )


@pytest.mark.parametrize(
    "recipe,message",
    [
        (RecipeInput("  ", ("ron",), ("mezclar",), ("p1",)), "nombre"),
        (RecipeInput("Mojito", (" ",), ("mezclar",), ("p1",)), "ingrediente"),
        (RecipeInput("Mojito", ("ron",), (" ",), ("p1",)), "preparación"),
    ],
)
def test_recipe_rejects_missing_required_text(recipe, message):
    with pytest.raises(RecipeValidationError, match=message):
        validate_recipe(recipe)


def test_recipe_normalizes_fields_removes_blanks_and_deduplicates_products():
    recipe = validate_recipe(RecipeInput(
        " Mojito ", (" Ron ", " ", " Menta "), (" Mezclar ", " "), (" p1 ", "p1", ""), False
    ))
    assert recipe == RecipeInput("Mojito", ("Ron", "Menta"), ("Mezclar",), ("p1",), False)
