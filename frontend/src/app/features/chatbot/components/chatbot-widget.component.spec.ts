import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { ChatbotApiService } from '../data-access/chatbot-api.service';
import { ChatbotWidgetComponent } from './chatbot-widget.component';

describe('ChatbotWidgetComponent', () => {
  const api = { ask: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  async function render() {
    await TestBed.configureTestingModule({
      imports: [ChatbotWidgetComponent],
      providers: [provideRouter([]), { provide: ChatbotApiService, useValue: api }],
    }).compileComponents();
    const fixture = TestBed.createComponent(ChatbotWidgetComponent);
    fixture.detectChanges();
    return fixture;
  }

  it('opens a compact chat panel from the persistent floating button', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button[aria-label="Abrir asistente Sureño"]')?.click();
    fixture.detectChanges();

    expect(element.querySelector('[role="dialog"]')).toBeTruthy();
    expect(element.querySelector('input[name="chatQuestion"]')).toBeTruthy();
  });

  it('offers one-tap questions for registration, purchasing, and product help', async () => {
    api.ask.mockReturnValue(of({ matched: true, answer: 'Abre Crear cuenta.', faq_id: 'faq-registration' }));
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button[aria-label="Abrir asistente Sureño"]')?.click();
    fixture.detectChanges();

    const registrationPrompt = element.querySelector<HTMLButtonElement>('[data-chat-prompt="registration"]');
    expect(registrationPrompt).toBeTruthy();
    for (const prompt of ['purchase', 'tracking', 'prices', 'recommendations', 'cocktails']) {
      expect(element.querySelector(`[data-chat-prompt="${prompt}"]`)).toBeTruthy();
    }
    registrationPrompt?.click();
    fixture.detectChanges();

    expect(api.ask).toHaveBeenCalledWith('¿Cómo me registro?');
  });

  it('closes the chat panel when clicking outside the widget', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button[aria-label="Abrir asistente Sureño"]')?.click();
    fixture.detectChanges();
    expect(element.querySelector('[role="dialog"]')).toBeTruthy();

    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();

    expect(element.querySelector('[role="dialog"]')).toBeNull();
  });

  it('keeps the chat panel open when clicking inside it', async () => {
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button[aria-label="Abrir asistente Sureño"]')?.click();
    fixture.detectChanges();

    element.querySelector<HTMLInputElement>('#floating-chat-question')?.click();
    fixture.detectChanges();

    expect(element.querySelector('[role="dialog"]')).toBeTruthy();
  });

  it('sends a question and presents the chatbot response', async () => {
    api.ask.mockReturnValue(of({ matched: true, answer: 'Puedes comprar desde el catálogo.', faq_id: 'faq-1' }));
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button[aria-label="Abrir asistente Sureño"]')?.click();
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as { question: string; ask: () => void };
    component.question = '¿Cómo compro?';
    component.ask();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(api.ask).toHaveBeenCalledWith('¿Cómo compro?');
    expect(element.textContent).toContain('Puedes comprar desde el catálogo.');
  });

  it('shows an inline error when the chatbot service is unavailable', async () => {
    api.ask.mockReturnValue(throwError(() => new Error('offline')));
    const fixture = await render();
    const element = fixture.nativeElement as HTMLElement;
    element.querySelector<HTMLButtonElement>('button[aria-label="Abrir asistente Sureño"]')?.click();
    fixture.detectChanges();
    const component = fixture.componentInstance as unknown as { question: string; ask: () => void };
    component.question = '¿Cómo compro?';
    component.ask();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(element.querySelector('[role="alert"]')?.textContent).toContain('No pudimos enviar la consulta');
  });
});
