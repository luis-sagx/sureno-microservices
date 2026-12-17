import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ChatbotApiService } from './chatbot-api.service';

describe('ChatbotApiService', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends questions to the rule-based FAQ endpoint', () => {
    let result: unknown;
    TestBed.inject(ChatbotApiService).ask('¿Cómo compro?').subscribe((value) => result = value);
    const request = http.expectOne('/api/chatbot/query');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ question: '¿Cómo compro?' });
    request.flush({ matched: true, answer: 'Regístrate.', faq_id: 'faq-id' });
    expect(result).toEqual(expect.objectContaining({ matched: true, answer: 'Regístrate.' }));
  });
});
