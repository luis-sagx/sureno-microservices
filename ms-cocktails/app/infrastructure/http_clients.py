import os

import httpx
from fastapi import HTTPException


class CatalogHttpClient:
    def __init__(self, base_url: str | None = None):
        self.base_url = (base_url or os.getenv("CATALOG_SERVICE_URL", "http://localhost:3002")).rstrip("/")

    def validate_products(self, product_ids: list[str]) -> None:
        try:
            with httpx.Client(timeout=3.0) as client:
                for product_id in product_ids:
                    response = client.get(f"{self.base_url}/catalog/products/{product_id}")
                    if response.status_code == 404:
                        raise HTTPException(status_code=422, detail="Una receta referencia un producto inexistente o inactivo.")
                    response.raise_for_status()
        except HTTPException:
            raise
        except httpx.HTTPError as error:
            raise HTTPException(status_code=503, detail="El catálogo no está disponible para validar productos.") from error

    def product_ids_by_name(self, names: list[str]) -> dict[str, str]:
        try:
            response = httpx.get(
                f"{self.base_url}/catalog/products",
                params={"page": 1, "page_size": 100},
                timeout=3.0,
            )
            response.raise_for_status()
        except httpx.HTTPError as error:
            raise RuntimeError("El catálogo no está disponible para preparar recetas iniciales.") from error

        requested = {name.casefold() for name in names}
        payload = response.json()
        products = payload.get("items", []) if isinstance(payload, dict) else payload
        return {
            product["nombre"]: product["id"]
            for product in products
            if product.get("nombre", "").casefold() in requested and product.get("id")
        }


class SessionHttpClient:
    def __init__(self, base_url: str | None = None):
        self.base_url = (base_url or os.getenv("AUTH_SERVICE_URL", "http://localhost:3001")).rstrip("/")

    def require_admin(self, cookie: str | None) -> str:
        if not cookie:
            raise HTTPException(status_code=401, detail="Debes iniciar sesión.")
        try:
            response = httpx.get(f"{self.base_url}/sessions/me", headers={"cookie": cookie}, timeout=3.0)
        except httpx.HTTPError as error:
            raise HTTPException(status_code=503, detail="El servicio de autenticación no está disponible.") from error
        if response.status_code == 401:
            raise HTTPException(status_code=401, detail="La sesión no es válida.")
        if not response.is_success:
            raise HTTPException(status_code=503, detail="No se pudo validar la sesión.")
        principal = response.json()
        if "ADMIN" not in principal.get("roles", []):
            raise HTTPException(status_code=403, detail="Se requiere rol de administrador.")
        return principal.get("userId", "")
