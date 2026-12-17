import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChatbotApiService } from '../data-access/chatbot-api.service';
import { ChatAnswer, FAQ } from '../models/faq.models';

@Component({
  selector: 'app-chatbot-page',
  imports: [CommonModule, FormsModule],
  templateUrl: './chatbot.page.html',
})
export class ChatbotPage implements OnInit {
  private readonly api = inject(ChatbotApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly faqs = signal<FAQ[]>([]);
  protected readonly answer = signal<ChatAnswer | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected question = '';

  ngOnInit() {
    if (!this.isBrowser) return;
    this.api.faqs().subscribe({
      next: (faqs) => this.faqs.set(faqs),
      error: () => this.error.set('No pudimos cargar las preguntas frecuentes.'),
    });
  }

  protected ask(question = this.question) {
    const normalized = question.trim();
    if (!normalized || this.loading()) return;
    this.question = normalized;
    this.answer.set(null);
    this.error.set('');
    this.loading.set(true);
    this.api.ask(normalized).subscribe({
      next: (answer) => { this.answer.set(answer); this.loading.set(false); },
      error: () => { this.error.set('No pudimos enviar la consulta. Inténtalo nuevamente.'); this.loading.set(false); },
    });
  }
}
