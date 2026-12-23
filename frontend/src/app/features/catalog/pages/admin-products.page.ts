import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, OnInit, PLATFORM_ID, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../../core/auth.service';
import { CatalogApiService } from '../data-access/catalog-api.service';
import { Category, CreateProductInput } from '../models/catalog.models';

@Component({
  selector: 'app-admin-products-page',
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './admin-products.page.html',
})
export class AdminProductsPage implements OnInit {
  protected readonly auth = inject(AuthService);
  private readonly catalog = inject(CatalogApiService);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private categoriesLoaded = false;

  protected readonly categories = signal<Category[]>([]);
  protected readonly loadingCategories = signal(false);
  protected readonly saving = signal(false);
  protected readonly error = signal('');
  protected readonly notice = signal('');

  protected categoryId = '';
  protected name = '';
  protected description = '';
  protected imageUrl = '';
  protected volumeMl: number | null = 750;
  protected alcoholDegree: number | null = null;
  protected available = true;
  protected includeUnit = true;
  protected includeCase = false;
  protected unitsPerCase = 12;

  private readonly loadAfterSession = effect(() => {
    const user = this.auth.user();
    const restoring = this.auth.restoring();
    if (this.isBrowser && user?.roles.includes('ADMIN') && !restoring && !this.categoriesLoaded) {
      this.loadCategories();
    }
  });

  ngOnInit() {
    if (this.isBrowser) this.auth.restoreSession();
  }

  protected isAdmin() {
    return this.auth.user()?.roles.includes('ADMIN') === true;
  }

  protected loadCategories() {
    this.categoriesLoaded = true;
    this.loadingCategories.set(true);
    this.error.set('');
    this.catalog.categories().subscribe({
      next: (categories) => {
        this.categories.set(categories.filter((category) => category.activo));
        this.loadingCategories.set(false);
      },
      error: (error) => {
        this.loadingCategories.set(false);
        this.showError(error);
      },
    });
  }

  protected createProduct() {
    if (!this.isAdmin()) return;
    if (!this.includeUnit && !this.includeCase) {
      this.error.set('Agrega al menos una presentación activa.');
      this.notice.set('');
      return;
    }
    if (this.imageUrl.trim() && !this.isValidImageUrl(this.imageUrl)) {
      this.error.set('La imagen debe usar una dirección web HTTP o HTTPS válida.');
      this.notice.set('');
      return;
    }

    const presentaciones: CreateProductInput['presentaciones'] = [];
    if (this.includeUnit) presentaciones.push({ tipo: 'UNIDAD', unidades_por_presentacion: 1, activo: true });
    if (this.includeCase) presentaciones.push({ tipo: 'CAJA', unidades_por_presentacion: Number(this.unitsPerCase), activo: true });

    const input: CreateProductInput = {
      category_id: this.categoryId,
      nombre: this.name.trim(),
      descripcion: this.description.trim() || null,
      imagen_url: this.imageUrl.trim() || null,
      volumen_ml: this.volumeMl === null || this.volumeMl === undefined ? null : Number(this.volumeMl),
      grado_alcohol: this.alcoholDegree === null || this.alcoholDegree === undefined ? null : Number(this.alcoholDegree),
      disponible: this.available,
      activo: true,
      presentaciones,
    };

    this.saving.set(true);
    this.error.set('');
    this.notice.set('');
    this.catalog.createProduct(input).subscribe({
      next: (product) => {
        this.saving.set(false);
        this.notice.set(`Producto creado: ${product.nombre}.`);
        this.resetForm();
      },
      error: (error) => {
        this.saving.set(false);
        this.showError(error);
      },
    });
  }

  protected isValidImageUrl(value: string): boolean {
    try {
      const url = new URL(value.trim());
      return url.protocol === 'https:' || url.protocol === 'http:';
    } catch {
      return false;
    }
  }

  protected clearImage() {
    this.imageUrl = '';
  }

  private resetForm() {
    this.categoryId = '';
    this.name = '';
    this.description = '';
    this.imageUrl = '';
    this.volumeMl = 750;
    this.alcoholDegree = null;
    this.available = true;
    this.includeUnit = true;
    this.includeCase = false;
    this.unitsPerCase = 12;
  }

  private showError(error: { error?: { message?: string | string[]; detail?: string }; message?: string }) {
    const message = error?.error?.detail ?? error?.error?.message ?? error?.message;
    this.error.set(Array.isArray(message) ? message.join(' ') : message ?? 'No se pudo crear el producto.');
  }
}
