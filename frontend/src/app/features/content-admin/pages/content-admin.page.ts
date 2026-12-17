import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import { CatalogApiService } from '../../catalog/data-access/catalog-api.service';
import { Category, Product } from '../../catalog/models/catalog.models';
import { ChatbotApiService } from '../../chatbot/data-access/chatbot-api.service';
import { FAQ } from '../../chatbot/models/faq.models';
import { CocktailsApiService } from '../../cocktails/data-access/cocktails-api.service';
import { Recipe } from '../../cocktails/models/recipe.models';
import { RecommendationsApiService } from '../../recommendations/data-access/recommendations-api.service';
import { RecommendationRule } from '../../recommendations/models/recommendation.models';

type ContentTab = 'recommendations' | 'cocktails' | 'faqs';

@Component({
  selector: 'app-content-admin-page',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './content-admin.page.html',
})
export class ContentAdminPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogApiService);
  private readonly recommendations = inject(RecommendationsApiService);
  private readonly cocktails = inject(CocktailsApiService);
  private readonly chatbot = inject(ChatbotApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private loaded = false;

  protected readonly tab = signal<ContentTab>('recommendations');
  protected readonly categories = signal<Category[]>([]);
  protected readonly products = signal<Product[]>([]);
  protected readonly rules = signal<RecommendationRule[]>([]);
  protected readonly recipes = signal<Recipe[]>([]);
  protected readonly faqs = signal<FAQ[]>([]);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  protected selectedRuleId = '';
  protected ruleEvent = '';
  protected ruleLabel = '';
  protected ruleCategoryIds: string[] = [];
  protected ruleMaxProducts = 3;

  protected selectedRecipeId = '';
  protected recipeName = '';
  protected recipeDescription = '';
  protected recipeIngredients = '';
  protected recipePreparation = '';
  protected recipeProductIds: string[] = [];

  protected selectedFAQId = '';
  protected faqQuestion = '';
  protected faqAnswer = '';
  protected faqKeywords = '';
  protected faqCategory = 'general';

  private readonly loadAfterSession = effect(() => {
    const user = this.auth.user();
    if (this.isBrowser && user?.roles.includes('ADMIN') && !this.loaded) this.loadAll();
  });

  ngOnInit() {
    if (this.isBrowser) this.auth.restoreSession();
  }

  protected selectTab(tab: ContentTab) {
    this.tab.set(tab);
    this.error.set('');
    this.notice.set('');
  }

  private loadAll() {
    this.loaded = true;
    this.catalog.categories().subscribe({ next: (items) => this.categories.set(items), error: () => undefined });
    this.catalog.products({ page: 1, page_size: 100 }).subscribe({ next: (items) => this.products.set(items.items), error: () => undefined });
    this.loadRules();
    this.loadRecipes();
    this.loadFAQs();
  }

  protected loadRules() {
    this.recommendations.adminRules().subscribe({ next: (items) => this.rules.set(items), error: (error) => this.showError(error) });
  }

  protected loadRecipes() {
    this.cocktails.adminRecipes().subscribe({ next: (items) => this.recipes.set(items), error: (error) => this.showError(error) });
  }

  protected loadFAQs() {
    this.chatbot.adminFaqs().subscribe({ next: (items) => this.faqs.set(items), error: (error) => this.showError(error) });
  }

  protected selectRule(rule: RecommendationRule) {
    this.selectedRuleId = rule.id;
    this.ruleEvent = rule.event;
    this.ruleLabel = rule.label;
    this.ruleCategoryIds = [...rule.category_ids];
    this.ruleMaxProducts = rule.max_products;
    this.error.set('');
  }

  protected newRule() {
    this.selectedRuleId = '';
    this.ruleEvent = '';
    this.ruleLabel = '';
    this.ruleCategoryIds = [];
    this.ruleMaxProducts = 3;
  }

  protected saveRule() {
    this.busy.set(true);
    const input = { event: this.ruleEvent.trim(), label: this.ruleLabel.trim(), category_ids: this.ruleCategoryIds, max_products: Number(this.ruleMaxProducts) };
    const request = this.selectedRuleId
      ? this.recommendations.updateRule(this.selectedRuleId, input)
      : this.recommendations.createRule(input);
    request.subscribe({
      next: () => { this.busy.set(false); this.notice.set('Regla guardada.'); this.loadRules(); },
      error: (error) => { this.busy.set(false); this.showError(error); },
    });
  }

  protected toggleRule(rule: RecommendationRule) {
    const input = {
      event: rule.event,
      label: rule.label,
      category_ids: rule.category_ids,
      max_products: rule.max_products,
      active: !rule.active,
    };
    const request = rule.active
      ? this.recommendations.deactivateRule(rule.id)
      : this.recommendations.updateRule(rule.id, input);
    request.subscribe({
      next: () => { this.notice.set(rule.active ? 'Regla desactivada.' : 'Regla activada.'); if (rule.active && this.selectedRuleId === rule.id) this.newRule(); this.loadRules(); },
      error: (error) => this.showError(error),
    });
  }

  protected selectRecipe(recipe: Recipe) {
    this.selectedRecipeId = recipe.id;
    this.recipeName = recipe.name;
    this.recipeDescription = recipe.description ?? '';
    this.recipeIngredients = recipe.ingredients.join('\n');
    this.recipePreparation = recipe.preparation.join('\n');
    this.recipeProductIds = [...recipe.related_product_ids];
    this.error.set('');
  }

  protected newRecipe() {
    this.selectedRecipeId = '';
    this.recipeName = '';
    this.recipeDescription = '';
    this.recipeIngredients = '';
    this.recipePreparation = '';
    this.recipeProductIds = [];
  }

  protected saveRecipe() {
    this.busy.set(true);
    const input = {
      name: this.recipeName.trim(),
      description: this.recipeDescription.trim(),
      ingredients: this.lines(this.recipeIngredients),
      preparation: this.lines(this.recipePreparation),
      related_product_ids: this.recipeProductIds,
    };
    const request = this.selectedRecipeId
      ? this.cocktails.updateRecipe(this.selectedRecipeId, input)
      : this.cocktails.createRecipe(input);
    request.subscribe({
      next: () => { this.busy.set(false); this.notice.set('Receta guardada.'); this.loadRecipes(); },
      error: (error) => { this.busy.set(false); this.showError(error); },
    });
  }

  protected toggleRecipe(recipe: Recipe) {
    this.cocktails.setRecipeActive(recipe.id, !recipe.active).subscribe({
      next: () => { this.notice.set(recipe.active ? 'Receta desactivada.' : 'Receta publicada.'); this.loadRecipes(); },
      error: (error) => this.showError(error),
    });
  }

  protected selectFAQ(faq: FAQ) {
    this.selectedFAQId = faq.id;
    this.faqQuestion = faq.question;
    this.faqAnswer = faq.answer;
    this.faqKeywords = faq.keywords.join(', ');
    this.faqCategory = faq.category;
    this.error.set('');
  }

  protected newFAQ() {
    this.selectedFAQId = '';
    this.faqQuestion = '';
    this.faqAnswer = '';
    this.faqKeywords = '';
    this.faqCategory = 'general';
  }

  protected saveFAQ() {
    this.busy.set(true);
    const input = {
      question: this.faqQuestion.trim(),
      answer: this.faqAnswer.trim(),
      keywords: this.faqKeywords.split(',').map((value) => value.trim()).filter(Boolean),
      category: this.faqCategory.trim() || 'general',
    };
    const request = this.selectedFAQId
      ? this.chatbot.updateFAQ(this.selectedFAQId, input)
      : this.chatbot.createFAQ(input);
    request.subscribe({
      next: () => { this.busy.set(false); this.notice.set('Pregunta frecuente guardada.'); this.loadFAQs(); },
      error: (error) => { this.busy.set(false); this.showError(error); },
    });
  }

  protected toggleFAQ(faq: FAQ) {
    this.chatbot.setFAQActive(faq.id, !faq.active).subscribe({
      next: () => { this.notice.set(faq.active ? 'Pregunta desactivada.' : 'Pregunta publicada.'); this.loadFAQs(); },
      error: (error) => this.showError(error),
    });
  }

  protected isAdmin() {
    return this.auth.user()?.roles.includes('ADMIN') === true;
  }

  protected productName(productId: string) {
    return this.products().find((product) => product.id === productId)?.nombre ?? productId;
  }

  private lines(value: string) {
    return value.split('\n').map((line) => line.trim()).filter(Boolean);
  }

  private showError(error: { error?: { detail?: string | { msg?: string }[] }; message?: string }) {
    const detail = error?.error?.detail;
    this.error.set(typeof detail === 'string' ? detail : error?.message ?? 'No se pudo completar la operación.');
  }
}
