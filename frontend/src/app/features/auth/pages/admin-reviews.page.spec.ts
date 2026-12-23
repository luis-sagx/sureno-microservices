import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { AuthService } from '../../../core/auth.service';
import { AuthUser } from '../../../core/session.models';
import { AdminReviewsApiService, PendingReviews } from '../data-access/admin-reviews-api.service';
import { AdminReviewsPage } from './admin-reviews.page';

const pending: PendingReviews = {
  business_accounts: [{
    business_account_id: 'business-1', user_id: 'user-2', username: 'tienda', ruc: '1791234567001',
    razon_social: 'Comercial Sureña', nombre_comercial: 'Sureña', direccion_negocio: 'Quito',
    estado_solicitud: 'PENDING', solicitada_en: '2026-12-17T10:00:00Z',
  }],
};

describe('AdminReviewsPage', () => {
  const user = signal<AuthUser | null>({ userId: 'admin-1', username: 'admin', roles: ['ADMIN'] });
  const restoring = signal(false);
  const listPending = vi.fn();
  const reviewBusiness = vi.fn();

  beforeEach(async () => {
    user.set({ userId: 'admin-1', username: 'admin', roles: ['ADMIN'] });
    restoring.set(false);
    listPending.mockReset().mockReturnValue(of(pending));
    reviewBusiness.mockReset().mockReturnValue(of({ business_account_id: 'business-1', estado_solicitud: 'REJECTED' }));
    await TestBed.configureTestingModule({
      imports: [AdminReviewsPage],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: { user: user.asReadonly(), restoring: restoring.asReadonly(), restoreSession: vi.fn() } },
        {
          provide: AdminReviewsApiService,
          useValue: { listPending, reviewBusinessAccount: reviewBusiness },
        },
      ],
    }).compileComponents();
  });

  it('shows only pending B2B accounts for admin approval', async () => {
    const fixture = TestBed.createComponent(AdminReviewsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.textContent).toContain('Comercial Sureña');
    expect(element.textContent).not.toContain('Identidad');
    expect(element.querySelector('[data-approve-person]')).toBeNull();
    expect(element.textContent).toContain('B2B');
  });

  it('requires and submits a reason when rejecting a business account', async () => {
    const fixture = TestBed.createComponent(AdminReviewsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
    const reason = element.querySelector<HTMLTextAreaElement>('textarea[name="reason-business-1"]')!;
    reason.value = 'Falta documentación';
    reason.dispatchEvent(new Event('input'));
    element.querySelector<HTMLButtonElement>('[data-reject-business="business-1"]')!.click();
    fixture.detectChanges();
    expect(reviewBusiness).toHaveBeenCalledWith('business-1', 'REJECTED', 'Falta documentación');
  });

  it('approves a B2B account without requesting identity approval', async () => {
    const fixture = TestBed.createComponent(AdminReviewsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('[data-approve-business="business-1"]')!.click();
    fixture.detectChanges();

    expect(reviewBusiness).toHaveBeenCalledWith('business-1', 'APPROVED', undefined);
    expect(element.querySelector('[role="status"]')?.textContent).toContain('Cuenta B2B aprobada');
  });

  it('does not show review actions to a non-admin', async () => {
    user.set({ userId: 'customer-1', username: 'cliente', roles: ['CUSTOMER'] });
    const fixture = TestBed.createComponent(AdminReviewsPage);
    fixture.detectChanges();
    await fixture.whenStable();
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('[data-approve-business]')).toBeNull();
    expect(element.textContent).toContain('requiere una cuenta administradora');
    expect(listPending).not.toHaveBeenCalled();
  });
});
