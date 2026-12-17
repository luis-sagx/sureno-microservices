import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ChatAnswer, FAQ, FAQInput } from '../models/faq.models';

const API = '/api/chatbot';

@Injectable({ providedIn: 'root' })
export class ChatbotApiService {
  private readonly http = inject(HttpClient);

  faqs(): Observable<FAQ[]> {
    return this.http.get<FAQ[]>(`${API}/faqs`);
  }

  ask(question: string): Observable<ChatAnswer> {
    return this.http.post<ChatAnswer>(`${API}/query`, { question });
  }

  adminFaqs(): Observable<FAQ[]> {
    return this.http.get<FAQ[]>(`${API}/admin/faqs`);
  }

  createFAQ(input: FAQInput): Observable<FAQ> {
    return this.http.post<FAQ>(`${API}/admin/faqs`, input);
  }

  updateFAQ(id: string, input: FAQInput): Observable<FAQ> {
    return this.http.patch<FAQ>(`${API}/admin/faqs/${encodeURIComponent(id)}`, input);
  }

  setFAQActive(id: string, active: boolean): Observable<FAQ> {
    return this.http.patch<FAQ>(`${API}/admin/faqs/${encodeURIComponent(id)}/active`, null, {
      params: { active: String(active) },
    });
  }
}
