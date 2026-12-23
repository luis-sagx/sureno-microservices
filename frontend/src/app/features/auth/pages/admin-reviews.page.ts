import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import {
  AdminReviewsApiService,
  PendingBusinessReview,
  ReviewDecision,
} from '../data-access/admin-reviews-api.service';

@Component({
  selector: 'app-admin-reviews-page',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-reviews.page.html',
})
export class AdminReviewsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly api = inject(AdminReviewsApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private loaded = false;

  protected readonly businesses = signal<PendingBusinessReview[]>([]);
  protected readonly loading = signal(false);
  protected readonly busyId = signal('');
  protected readonly error = signal('');
  protected readonly notice = signal('');
  protected readonly rejectionReasons = signal<Record<string, string>>({});

  private readonly loadAfterSession = effect(() => {
    const user = this.auth.user();
    const restoring = this.auth.restoring();
    if (this.isBrowser && user?.roles.includes('ADMIN') && !restoring && !this.loaded) this.load();
  });

  ngOnInit() {
    if (this.isBrowser) this.auth.restoreSession();
  }

  protected load() {
    this.loaded = true;
    this.loading.set(true);
    this.error.set('');
    this.api.listPending().subscribe({
      next: (result) => {
        this.businesses.set(result.business_accounts);
        this.loading.set(false);
      },
      error: (error) => {
        this.loading.set(false);
        this.showError(error);
      },
    });
  }

  protected setRejectionReason(accountId: string, reason: string) {
    this.rejectionReasons.update((values) => ({ ...values, [accountId]: reason }));
  }

  protected reviewBusiness(account: PendingBusinessReview, decision: ReviewDecision) {
    const reason = (this.rejectionReasons()[account.business_account_id] ?? '').trim();
    if (decision === 'REJECTED' && !reason) {
      this.error.set('Escribe el motivo para rechazar la solicitud comercial.');
      this.notice.set('');
      return;
    }
    this.busyId.set(account.business_account_id);
    this.error.set('');
    this.notice.set('');
    this.api.reviewBusinessAccount(account.business_account_id, decision, decision === 'REJECTED' ? reason : undefined).subscribe({
      next: () => {
        this.busyId.set('');
        this.businesses.update((items) => items.filter((item) => item.business_account_id !== account.business_account_id));
        this.notice.set(decision === 'APPROVED' ? 'Cuenta B2B aprobada.' : 'Solicitud B2B rechazada.');
        this.rejectionReasons.update((values) => {
          const remaining = { ...values };
          delete remaining[account.business_account_id];
          return remaining;
        });
      },
      error: (error) => {
        this.busyId.set('');
        this.showError(error);
      },
    });
  }

  protected isAdmin() {
    return this.auth.user()?.roles.includes('ADMIN') === true;
  }

  private showError(error: { error?: { message?: string; detail?: string }; message?: string }) {
    this.error.set(error?.error?.detail ?? error?.error?.message ?? error?.message ?? 'No se pudo completar la revisión.');
  }
}
