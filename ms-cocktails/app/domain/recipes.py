from dataclasses import dataclass


class RecipeValidationError(ValueError):
    pass


@dataclass(frozen=True)
class RecipeInput:
    name: str
    ingredients: tuple[str, ...]
    preparation: tuple[str, ...]
    related_product_ids: tuple[str, ...]
    active: bool = True


def validate_recipe(recipe: RecipeInput) -> RecipeInput:
    name = recipe.name.strip()
    ingredients = tuple(item.strip() for item in recipe.ingredients if item.strip())
    preparation = tuple(item.strip() for item in recipe.preparation if item.strip())
    product_ids = tuple(dict.fromkeys(item.strip() for item in recipe.related_product_ids if item.strip()))
    if not name:
        raise RecipeValidationError("El nombre de la receta es obligatorio.")
    if not ingredients:
        raise RecipeValidationError("La receta debe incluir al menos un ingrediente.")
    if not preparation:
        raise RecipeValidationError("La receta debe incluir pasos de preparación.")
    if not product_ids:
        raise RecipeValidationError("Debe relacionarse al menos un producto relacionado.")
    return RecipeInput(name, ingredients, preparation, product_ids, recipe.active)
