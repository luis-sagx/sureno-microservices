import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ChatbotApiService } from '../data-access/chatbot-api.service';
import { ChatAnswer } from '../models/faq.models';

@Component({
  selector: 'app-chatbot-widget',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './chatbot-widget.component.html',
})
export class ChatbotWidgetComponent {
  private readonly api = inject(ChatbotApiService);
  private readonly host = inject(ElementRef<HTMLElement>);
  protected readonly opened = signal(false);
  protected readonly loading = signal(false);
  protected readonly answer = signal<ChatAnswer | null>(null);
  protected readonly error = signal('');
  protected question = '';
  protected readonly quickQuestions = [
    { id: 'registration', label: 'Crear una cuenta', question: '¿Cómo me registro?' },
    { id: 'purchase', label: 'Hacer un pedido', question: '¿Cómo hago un pedido?' },
    { id: 'tracking', label: 'Seguir mi pedido', question: '¿Dónde veo el estado de mi pedido?' },
    { id: 'prices', label: 'Consultar precios', question: '¿Dónde veo los precios?' },
    { id: 'recommendations', label: 'Elegir por evento', question: '¿Cómo funcionan las recomendaciones?' },
    { id: 'cocktails', label: 'Ver recetas', question: '¿Dónde encuentro recetas de cócteles?' },
  ];

  protected toggle() {
    this.opened.update((value) => !value);
    this.error.set('');
  }

  @HostListener('document:click', ['$event'])
  protected closeOnOutsideClick(event: MouseEvent) {
    if (!this.opened()) return;
    const target = event.target;
    if (target instanceof Node && !this.host.nativeElement.contains(target)) {
      this.opened.set(false);
    }
  }

  protected ask(prompt = this.question) {
    const question = prompt.trim();
    if (!question || this.loading()) return;

    this.question = question;
    this.loading.set(true);
    this.answer.set(null);
    this.error.set('');
    this.api.ask(question).subscribe({
      next: (answer) => {
        this.answer.set(answer);
        this.loading.set(false);
        this.question = '';
      },
      error: () => {
        this.error.set('No pudimos enviar la consulta. Inténtalo nuevamente.');
        this.loading.set(false);
      },
    });
  }
}
