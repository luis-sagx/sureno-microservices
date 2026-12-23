import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export interface PendingBusinessReview {
  business_account_id: string;
  user_id: string;
  username: string;
  ruc: string;
  razon_social: string;
  nombre_comercial: string | null;
  direccion_negocio: string;
  estado_solicitud: 'PENDING';
  solicitada_en: string;
}

export interface PendingReviews {
  business_accounts: PendingBusinessReview[];
}

export type ReviewDecision = 'APPROVED' | 'REJECTED';

const ADMIN_REVIEWS_API = '/api/auth/identity/admin';

@Injectable({ providedIn: 'root' })
export class AdminReviewsApiService {
  private readonly http = inject(HttpClient);

  listPending(): Observable<PendingReviews> {
    return this.http.get<PendingReviews>(`${ADMIN_REVIEWS_API}/pending-reviews`, { withCredentials: true });
  }

  reviewBusinessAccount(
    accountId: string,
    decision: ReviewDecision,
    reason?: string,
  ): Observable<unknown> {
    return this.http.patch(
      `${ADMIN_REVIEWS_API}/business-accounts/${encodeURIComponent(accountId)}/review`,
      { decision, ...(reason === undefined ? {} : { reason }) },
      { withCredentials: true },
    );
  }
}
