import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../../core/auth.service';
import { AuthUser } from '../../../core/session.models';
import { CatalogApiService } from '../../catalog/data-access/catalog-api.service';
import { ChatbotApiService } from '../../chatbot/data-access/chatbot-api.service';
import { CocktailsApiService } from '../../cocktails/data-access/cocktails-api.service';
import { RecommendationsApiService } from '../../recommendations/data-access/recommendations-api.service';
import { ContentAdminPage } from './content-admin.page';

describe('ContentAdminPage', () => {
  const user = signal<AuthUser | null>({ userId: 'admin-1', username: 'admin', roles: ['ADMIN'] });
  const restoring = signal(false);

  beforeEach(async () => {
    user.set({ userId: 'admin-1', username: 'admin', roles: ['ADMIN'] });
    restoring.set(false);
    await TestBed.configureTestingModule({
      imports: [ContentAdminPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: user.asReadonly(), restoring: restoring.asReadonly(), restoreSession: vi.fn() } },
        { provide: CatalogApiService, useValue: { categories: () => of([]), products: () => of({ items: [] }) } },
        { provide: RecommendationsApiService, useValue: { adminRules: () => of([]) } },
        { provide: CocktailsApiService, useValue: { adminRecipes: () => of([]) } },
        { provide: ChatbotApiService, useValue: { adminFaqs: () => of([]) } },
      ],
    }).compileComponents();
  });

  it('shows a clear empty state and a primary action when no recommendation rules exist', async () => {
    const fixture = TestBed.createComponent(ContentAdminPage);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const element = fixture.nativeElement as HTMLElement;

    expect(element.textContent).toContain('Aún no hay reglas de recomendación');
    expect(element.querySelector<HTMLButtonElement>('[aria-label="Crear primera regla"]')).not.toBeNull();
  });

  it('provides a clear empty state and icon action when the FAQ tab has no questions', async () => {
    const fixture = TestBed.createComponent(ContentAdminPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('[data-content-tab="faqs"]')!.click();
    fixture.detectChanges();

    expect(element.textContent).toContain('Aún no hay preguntas frecuentes');
    expect(element.querySelector<HTMLButtonElement>('[aria-label="Crear primera pregunta"]')).not.toBeNull();
  });
});
