import { Component, ElementRef, OnInit, ViewChild, inject, signal, viewChild } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, NavigationSkipped, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../auth.service';
import { ThemeService } from '../theme.service';
import { ChatbotWidgetComponent } from '../../features/chatbot/components/chatbot-widget.component';
import { CartPage } from '../../features/orders/pages/cart.page';

@Component({
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ChatbotWidgetComponent, CartPage],
  selector: 'app-root',
  styleUrl: './app.css',
  templateUrl: './app.html',
})
export class App implements OnInit {
  protected readonly menuOpen = signal(false);
  protected readonly accountMenuOpen = signal(false);
  protected readonly cartOpen = signal(false);
  protected readonly drawerCart = viewChild(CartPage);
  protected readonly theme = inject(ThemeService);
  private readonly router = inject(Router);
  @ViewChild('cartDrawer') private cartDrawer?: ElementRef<HTMLDialogElement>;

  constructor(protected readonly auth: AuthService) {
    this.router.events.pipe(takeUntilDestroyed()).subscribe((event) => {
      if (event instanceof NavigationEnd || event instanceof NavigationSkipped) this.closeCart();
    });
  }

  ngOnInit() {
    this.theme.initialize();
    this.auth.restoreSession();
  }

  protected closeMenu() {
    this.menuOpen.set(false);
  }

  protected toggleMenu() {
    this.menuOpen.update((open) => !open);
  }

  protected toggleAccountMenu() {
    this.accountMenuOpen.update((open) => !open);
  }

  protected closeAccountMenu() {
    this.accountMenuOpen.set(false);
  }

  protected openCart(trigger: HTMLButtonElement) {
    const drawer = this.cartDrawer?.nativeElement;
    if (!drawer || drawer.open) return;

    this.closeMenu();
    this.closeAccountMenu();
    trigger.focus();
    drawer.showModal();
    this.cartOpen.set(true);
  }

  protected closeCart() {
    if (!this.cartOpen()) return;

    this.cartDrawer?.nativeElement.close();
    this.cartOpen.set(false);
  }

  protected cancelCart(event: Event) {
    event.preventDefault();
    this.closeCart();
  }

  protected closeCartFromBackdrop(event: MouseEvent) {
    if (event.target === event.currentTarget) this.closeCart();
  }

  protected logout() {
    this.auth.logout().subscribe(() => {
      this.closeAccountMenu();
      void this.router.navigateByUrl('/');
    });
  }

  protected isAuthRoute() {
    const path = this.router.url.split(/[?#]/, 1)[0];
    return path === '/login' || path === '/registro';
  }
}
