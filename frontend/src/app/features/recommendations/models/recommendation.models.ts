export interface RecommendationEvent {
  event: string;
  label: string;
}

export interface RecommendedProduct {
  product_id: string;
  name: string;
  category_id: string;
  presentation_id: string;
  presentation_type: 'UNIDAD' | 'CAJA';
  amount: string;
  reason: string;
  quantity?: number;
  units_per_presentation?: number;
  line_total?: string;
}

export interface RecommendationResult {
  event: string;
  budget: string;
  items: RecommendedProduct[];
  total: string;
  remaining_budget: string;
  message: string | null;
  best_order?: { title: string; reason: string } | null;
  target_bottles?: number | null;
  total_bottles?: number;
}

export type RecommendationStrategy = 'ahorro' | 'variedad';

export interface RecommendationPreferences {
  preferred_category_id?: string;
  presentation_type?: RecommendedProduct['presentation_type'];
  target_bottles?: number;
  strategy?: RecommendationStrategy;
}

export interface RecommendationRule {
  id: string;
  event: string;
  label: string;
  category_ids: string[];
  max_products: number;
  active: boolean;
}

export type RecommendationRuleInput = Omit<RecommendationRule, 'id' | 'active'> & { active?: boolean };
