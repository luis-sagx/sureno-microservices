export interface Recipe {
  id: string;
  name: string;
  description?: string;
  ingredients: string[];
  preparation: string[];
  related_product_ids: string[];
  active: boolean;
}

export type RecipeInput = Omit<Recipe, 'id' | 'active'>;
