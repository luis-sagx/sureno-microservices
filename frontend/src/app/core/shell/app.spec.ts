import { signal, WritableSignal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { App } from './app';
import { routes } from '../../app.routes';
import { AuthService } from '../auth.service';
import { AuthUser } from '../session.models';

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
        provideRouter(routes),
        {
          provide: AuthService,
          useValue: {
            user: currentUser.asReadonly(),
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
    expect(links).toContain('/carrito');
    expect(links).not.toContain('/pedidos');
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
