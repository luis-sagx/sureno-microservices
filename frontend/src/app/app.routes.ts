import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/pages/home.page').then((module) => module.HomePage),
  },
  {
    path: 'quienes-somos',
    loadComponent: () => import('./features/about/pages/about.page').then((module) => module.AboutPage),
  },
  {
    path: 'catalogo',
    loadComponent: () => import('./features/catalog/pages/catalog.page').then((module) => module.CatalogPage),
  },
  {
    path: 'catalogo/producto/:id',
    loadComponent: () => import('./features/catalog/pages/product-detail.page').then((module) => module.ProductDetailPage),
  },
  {
    path: 'recomendaciones',
    loadComponent: () => import('./features/recommendations/pages/recommendations.page').then((module) => module.RecommendationsPage),
  },
  {
    path: 'cocteles',
    loadComponent: () => import('./features/cocktails/pages/cocktails.page').then((module) => module.CocktailsPage),
  },
  {
    path: 'ayuda',
    loadComponent: () => import('./features/chatbot/pages/chatbot.page').then((module) => module.ChatbotPage),
  },
  {
    path: 'carrito',
    loadComponent: () => import('./features/orders/pages/cart.page').then((module) => module.CartPage),
  },
  {
    path: 'pedidos',
    loadComponent: () => import('./features/orders/pages/orders.page').then((module) => module.OrdersPage),
  },
  {
    path: 'admin/productos',
    loadComponent: () => import('./features/catalog/pages/admin-products.page').then((module) => module.AdminProductsPage),
  },
  {
    path: 'admin/revisiones',
    loadComponent: () => import('./features/auth/pages/admin-reviews.page').then((module) => module.AdminReviewsPage),
  },
  {
    path: 'admin/contenido',
    loadComponent: () => import('./features/content-admin/pages/content-admin.page').then((module) => module.ContentAdminPage),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/pages/login.page').then((module) => module.LoginPage),
  },
  {
    path: 'registro',
    loadComponent: () => import('./features/auth/pages/signup.page').then((module) => module.SignupPage),
  },
  {
    path: 'cuenta',
    loadComponent: () =>
      import('./features/auth/pages/business-account-settings.page').then(
        (module) => module.BusinessAccountSettingsPage,
      ),
  },
  { path: 'about', redirectTo: 'quienes-somos', pathMatch: 'full' },
  { path: 'catalog', redirectTo: 'catalogo', pathMatch: 'full' },
  { path: 'auth/login', redirectTo: 'login', pathMatch: 'full' },
  { path: 'auth/signup', redirectTo: 'registro', pathMatch: 'full' },
  { path: '**', redirectTo: '' },
];
