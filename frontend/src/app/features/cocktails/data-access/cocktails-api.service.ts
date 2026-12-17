import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Recipe, RecipeInput } from '../models/recipe.models';

const API = '/api/cocktails';

@Injectable({ providedIn: 'root' })
export class CocktailsApiService {
  private readonly http = inject(HttpClient);

  recipes(productId?: string): Observable<Recipe[]> {
    const params = productId ? new HttpParams().set('product_id', productId) : undefined;
    return this.http.get<Recipe[]>(API, { params });
  }

  recipe(id: string): Observable<Recipe> {
    return this.http.get<Recipe>(`${API}/${encodeURIComponent(id)}`);
  }

  adminRecipes(): Observable<Recipe[]> {
    return this.http.get<Recipe[]>(`${API}/admin/recipes`);
  }

  createRecipe(input: RecipeInput): Observable<Recipe> {
    return this.http.post<Recipe>(`${API}/admin/recipes`, input);
  }

  updateRecipe(id: string, input: RecipeInput): Observable<Recipe> {
    return this.http.patch<Recipe>(`${API}/admin/recipes/${encodeURIComponent(id)}`, input);
  }

  setRecipeActive(id: string, active: boolean): Observable<Recipe> {
    const params = new HttpParams().set('active', String(active));
    return this.http.patch<Recipe>(`${API}/admin/recipes/${encodeURIComponent(id)}/active`, null, { params });
  }
}
