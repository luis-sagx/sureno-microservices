import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { App } from './app';
import { routes } from '../../app.routes';
import { AuthService } from '../auth.service';
import { AuthUser } from '../session.models';
import { Cart } from '../../features/orders/models/order.models';

function mockDialogMethods(dialog: HTMLDialogElement) {
  // jsdom does not implement these modal methods.
  dialog.showModal = () => { dialog.open = true; };
  dialog.close = () => { dialog.open = false; };
}

describe('App', () => {
  let currentUser: WritableSignal<AuthUser | null>;
  let logout: ReturnType<typeof vi.fn>;

  beforeEach(async () => {
    currentUser = signal<AuthUser | null>(null);
    logout = vi.fn(() => {
      currentUser.set(null);
      return of(undefined);
    });
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes),
        {
          provide: AuthService,
          useValue: {
            user: currentUser.asReadonly(),
            restoring: signal(false).asReadonly(),
            restoreSession: vi.fn(),
            logout,
            isApprovedBusiness: () => false,
          },
        },
      ],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('renders the Sureño brand and public navigation', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('img[alt="Licorería Sureño"]')).toBeTruthy();
    const links = [...compiled.querySelectorAll('nav a')].map((link) =>
      link.getAttribute('href'),
    );
    expect(links).toContain('/catalogo');
    expect(links).toContain('/quienes-somos');
    expect(links).not.toContain('/carrito');
    expect(compiled.querySelector('footer a[href="/carrito"]')).toBeTruthy();
    expect(links).not.toContain('/pedidos');
  });

  it.each(['button', 'escape', 'backdrop', 'navigation'])(
    'opens the cart in place and closes it via %s',
    async (reason) => {
      const fixture = TestBed.createComponent(App);
      const router = TestBed.inject(Router);
      await fixture.whenStable();
      const compiled = fixture.nativeElement as HTMLElement;
      const trigger = compiled.querySelector<HTMLButtonElement>(
        '.header-actions button[aria-label="Abrir carrito"]',
      );
      expect(trigger).toBeTruthy();
      expect(trigger?.querySelector('svg[aria-hidden="true"]')).toBeTruthy();

      const dialog = compiled.querySelector<HTMLDialogElement>(
        'dialog[aria-labelledby="cart-drawer-title"]',
      )!;
      expect(dialog.querySelector('app-cart-page')).toBeNull();
      mockDialogMethods(dialog);
      const startingUrl = router.url;
      trigger!.click();
      await fixture.whenStable();

      expect(router.url).toBe(startingUrl);
      expect(dialog.open).toBe(true);
      expect(dialog.querySelector('app-cart-page a[href="/login"]')).toBeTruthy();

      switch (reason) {
        case 'button':
          dialog.querySelector<HTMLButtonElement>('button[aria-label="Cerrar carrito"]')!.click();
          break;
        case 'escape':
          dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
          break;
        case 'backdrop':
          dialog.click();
          break;
        case 'navigation':
          dialog.querySelector<HTMLAnchorElement>('a[href="/login"]')!.click();
          break;
      }
      await fixture.whenStable();

      expect(dialog.open).toBe(false);
      expect(dialog.querySelector('app-cart-page')).toBeNull();
      if (reason === 'navigation') expect(router.url).toBe('/login');
    },
  );

  it.each(['/', '/carrito'])('refreshes a reopened cart after an in-flight removal from %s', async (path) => {
    currentUser.set({ userId: 'user-1', username: 'cliente', roles: ['CUSTOMER'] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const router = TestBed.inject(Router);
    const http = TestBed.inject(HttpTestingController);
    const compiled = fixture.nativeElement as HTMLElement;
    const dialog = compiled.querySelector('dialog')!;
    const trigger = compiled.querySelector<HTMLButtonElement>('button[aria-label="Abrir carrito"]')!;
    const close = dialog.querySelector<HTMLButtonElement>('button[aria-label="Cerrar carrito"]')!;
    mockDialogMethods(dialog);
    const cart: Cart = {
      currency: 'USD',
      subtotal: '12.00',
      items: [{
        id: 'item-1', product_id: 'product-1', product_name: 'Caña Sureña',
        presentation_id: 'unit-1', presentation_type: 'UNIDAD', units_per_presentation: 1,
        quantity: 1, unit_price: '12.00', line_total: '12.00', price_configured: true,
      }],
    };
    if (path === '/carrito') {
      await router.navigateByUrl(path);
      await fixture.whenStable();
      http.expectOne({ method: 'GET', url: '/api/orders/cart' }).flush(cart);
      await fixture.whenStable();
    }

    trigger.click();
    await fixture.whenStable();
    http.expectOne({ method: 'GET', url: '/api/orders/cart' }).flush(cart);
    await fixture.whenStable();
    const remove = [...dialog.querySelectorAll('button')].find((button) => button.textContent === 'Quitar')!;
    remove.click();
    const removal = http.expectOne({ method: 'DELETE', url: '/api/orders/cart/items/item-1' });
    close.click();
    await fixture.whenStable();
    trigger.click();
    await fixture.whenStable();

    http.expectNone({ method: 'GET', url: '/api/orders/cart' });
    removal.flush(null);
    await fixture.whenStable();
    const refreshes = http.match({ method: 'GET', url: '/api/orders/cart' });
    expect(refreshes).toHaveLength(path === '/carrito' ? 2 : 1);
    for (const refresh of refreshes) {
      refresh.flush({ currency: 'USD', subtotal: '0.00', items: [] } satisfies Cart);
    }
    await fixture.whenStable();
    expect(dialog.textContent).toContain('Tu carrito está vacío');
    if (path === '/carrito') {
      close.click();
      await fixture.whenStable();
      expect(compiled.querySelector('main app-cart-page')?.textContent).toContain('Tu carrito está vacío');
    }
    http.verify();
  });

  it('links to frequently asked questions from the footer only', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;

    expect(compiled.querySelector('nav a[href="/ayuda"]')).toBeNull();
    expect(compiled.querySelector('footer a[href="/ayuda"]')?.textContent).toContain('Preguntas frecuentes');
  });

  it.each(['/catalogo', '/recomendaciones', '/ayuda'])('uses the shared page title in %s', async (path) => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const router = TestBed.inject(Router);
    await router.navigateByUrl(path);
    await fixture.whenStable();

    expect((fixture.nativeElement as HTMLElement).querySelector('main h1.section-title.page-title')).toBeTruthy();
  });

  it('shows orders and sign out in the user menu and signs out when selected', async () => {
    currentUser.set({ userId: 'user-1', username: 'jefferson', roles: ['CUSTOMER'] });
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    const accountButton = compiled.querySelector<HTMLButtonElement>('.nav-account');
    expect(accountButton?.tagName).toBe('BUTTON');
    accountButton!.click();
    fixture.detectChanges();

    const accountMenu = compiled.querySelector('[role="menu"][aria-label="Menú de usuario"]');
    expect(accountMenu?.querySelector('a[href="/pedidos"]')?.textContent).toContain('Pedidos');
    expect(accountMenu?.querySelector('button[aria-label="Cerrar sesión"]')).toBeTruthy();

    accountMenu!.querySelector<HTMLButtonElement>('button[aria-label="Cerrar sesión"]')!.click();
    fixture.detectChanges();
    expect(logout).toHaveBeenCalledOnce();
    expect(compiled.querySelector('[role="menu"][aria-label="Menú de usuario"]')).toBeNull();
  });

  it('keeps a floating chatbot available while navigating between pages', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await fixture.whenStable();
    await router.navigateByUrl('/cocteles');
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('app-chatbot-widget')).toBeTruthy();
    expect(compiled.querySelector('button[aria-label="Abrir asistente Sureño"]')).toBeTruthy();

    await router.navigateByUrl('/catalogo');
    await fixture.whenStable();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('app-chatbot-widget')).toBeTruthy();
  });

  it('presents the account action with a decorative account icon', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const accountLink = compiled.querySelector<HTMLAnchorElement>('.nav-account');

    expect(accountLink?.getAttribute('href')).toBe('/login');
    expect(accountLink?.querySelector('svg[aria-hidden="true"]')).toBeTruthy();
  });

  it('marks the current page and applies the active navy palette to navigation', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await fixture.whenStable();
    await router.navigateByUrl('/');
    await fixture.whenStable();
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const activeLink = compiled.querySelector<HTMLAnchorElement>('.main-navigation a.active');

    expect(activeLink?.classList.contains('active')).toBe(true);
    expect(activeLink?.getAttribute('aria-current')).toBe('page');

    compiled.querySelector<HTMLButtonElement>('.theme-toggle')!.click();
    fixture.detectChanges();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('sureno-theme')).toBe('dark');
  });

  it('groups footer navigation under company, legal, and support headings', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const compiled = fixture.nativeElement as HTMLElement;
    const headings = [...compiled.querySelectorAll('.footer-column h2')].map((heading) =>
      heading.textContent?.trim(),
    );

    expect(headings).toEqual(['Empresa', 'Legal', 'Soporte']);
    expect(compiled.querySelector('.footer-brand img[alt="Licorería Sureño"]')).toBeTruthy();
    expect(compiled.querySelector('.footer-legal')?.textContent).toContain('mayores de 18 años');
  });

  it('shows standalone account screens and restores the store shell when returning', async () => {
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await fixture.whenStable();
    await router.navigateByUrl('/login');
    await fixture.whenStable();
    fixture.detectChanges();

    let compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('.site-header')).toBeNull();
    expect(compiled.querySelector('.site-footer')).toBeNull();
    expect(compiled.querySelector('[data-auth-card]')).toBeTruthy();
    expect(compiled.querySelector('a.auth-store-link')?.getAttribute('href')).toBe('/');
    expect(compiled.querySelector('input#username')).toBeTruthy();
    expect(compiled.querySelector('input#password')).toBeTruthy();

    await router.navigateByUrl('/registro');
    await fixture.whenStable();
    fixture.detectChanges();
    compiled = fixture.nativeElement as HTMLElement;
    expect(compiled.querySelector('[data-auth-card]')).toBeTruthy();
    expect(compiled.querySelector('input#cedula')).toBeTruthy();
    expect(compiled.textContent).toContain('18 años cumplidos');

    await router.navigateByUrl('/');
    await fixture.whenStable();
    fixture.detectChanges();
    expect(compiled.querySelector('.site-header')).toBeTruthy();
    expect(compiled.querySelector('.site-footer')).toBeTruthy();
  });

  it('offers the persistent theme control on both standalone account screens', async () => {
    localStorage.clear();
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await fixture.whenStable();

    await router.navigateByUrl('/login');
    await fixture.whenStable();
    fixture.detectChanges();
    let compiled = fixture.nativeElement as HTMLElement;
    let themeButton = compiled.querySelector<HTMLButtonElement>(
      '.auth-theme-toggle[aria-label="Cambiar a modo oscuro"]',
    );
    expect(themeButton).toBeTruthy();
    themeButton!.click();
    fixture.detectChanges();
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('sureno-theme')).toBe('dark');

    await router.navigateByUrl('/registro');
    await fixture.whenStable();
    fixture.detectChanges();
    compiled = fixture.nativeElement as HTMLElement;
    themeButton = compiled.querySelector<HTMLButtonElement>(
      '.auth-theme-toggle[aria-label="Cambiar a modo claro"]',
    );
    expect(themeButton).toBeTruthy();
    themeButton!.click();
    fixture.detectChanges();
    expect(document.documentElement.getAttribute('data-theme')).toBe('light');
    expect(localStorage.getItem('sureno-theme')).toBe('light');
  });

  it('declares the requested public pages and account routes', () => {
    const paths = routes.map((route) => route.path);
    expect(paths).toContain('');
    expect(paths).toContain('quienes-somos');
    expect(paths).toContain('catalogo');
    expect(paths).toContain('recomendaciones');
    expect(paths).toContain('cocteles');
    expect(paths).toContain('ayuda');
    expect(paths).toContain('admin/contenido');
    expect(paths).toContain('login');
    expect(paths).toContain('registro');
  });

  it('shows an accessible theme control that switches the page theme', () => {
    localStorage.clear();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const compiled = fixture.nativeElement as HTMLElement;
    const themeButton = compiled.querySelector<HTMLButtonElement>(
      'button[aria-label="Cambiar a modo oscuro"]',
    );

    expect(themeButton).toBeTruthy();
    themeButton!.click();
    fixture.detectChanges();

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(localStorage.getItem('sureno-theme')).toBe('dark');
  });
});
