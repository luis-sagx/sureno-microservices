import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { RecommendationEvent, RecommendationPreferences, RecommendationResult, RecommendationRule, RecommendationRuleInput } from '../models/recommendation.models';

const API = '/api/recommendations';

@Injectable({ providedIn: 'root' })
export class RecommendationsApiService {
  private readonly http = inject(HttpClient);

  events(): Observable<RecommendationEvent[]> {
    return this.http.get<RecommendationEvent[]>(`${API}/events`);
  }

  recommend(event: string, budget: number, preferences: RecommendationPreferences = {}): Observable<RecommendationResult> {
    let params = new HttpParams().set('event', event).set('budget', budget.toFixed(2));
    if (preferences.preferred_category_id) params = params.set('preferred_category_id', preferences.preferred_category_id);
    if (preferences.presentation_type) params = params.set('presentation_type', preferences.presentation_type);
    if (preferences.target_bottles !== undefined) params = params.set('target_bottles', preferences.target_bottles);
    if (preferences.strategy) params = params.set('strategy', preferences.strategy);
    return this.http.get<RecommendationResult>(API, { params });
  }

  adminRules(): Observable<RecommendationRule[]> {
    return this.http.get<RecommendationRule[]>(`${API}/admin/rules`);
  }

  createRule(input: RecommendationRuleInput): Observable<RecommendationRule> {
    return this.http.post<RecommendationRule>(`${API}/admin/rules`, input);
  }

  updateRule(id: string, input: RecommendationRuleInput): Observable<RecommendationRule> {
    return this.http.patch<RecommendationRule>(`${API}/admin/rules/${encodeURIComponent(id)}`, input);
  }

  deactivateRule(id: string): Observable<RecommendationRule> {
    return this.http.delete<RecommendationRule>(`${API}/admin/rules/${encodeURIComponent(id)}`);
  }
}
