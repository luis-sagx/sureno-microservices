import os

import httpx
from fastapi import HTTPException


class CatalogHttpClient:
    def __init__(self, base_url: str | None = None):
        self.base_url = (base_url or os.getenv("CATALOG_SERVICE_URL", "http://localhost:3002")).rstrip("/")

    def available_products(self) -> list[dict]:
        products: list[dict] = []
        try:
            with httpx.Client(timeout=4.0) as client:
                for page in range(1, 101):
                    response = client.get(
                        f"{self.base_url}/catalog/products",
                        params={"disponible": "true", "page": page, "page_size": 100},
                    )
                    response.raise_for_status()
                    items = response.json().get("items", [])
                    products.extend(item for item in items if item.get("activo", True) and item.get("disponible"))
                    if len(items) < 100:
                        return products
        except httpx.HTTPError as error:
            raise HTTPException(status_code=503, detail="El catálogo no está disponible.") from error
        return products


class PricingHttpClient:
    def __init__(self, base_url: str | None = None):
        self.base_url = (base_url or os.getenv("PRICING_SERVICE_URL", "http://localhost:3004")).rstrip("/")

    def quotes(self, presentation_ids: list[str], cookie: str | None) -> list[dict]:
        if not presentation_ids:
            return []
        try:
            response = httpx.get(
                f"{self.base_url}/prices/quotes",
                params={"presentation_ids": ",".join(presentation_ids)},
                headers={"cookie": cookie} if cookie else {},
                timeout=4.0,
            )
            response.raise_for_status()
            return response.json().get("items", [])
        except httpx.HTTPError as error:
            raise HTTPException(status_code=503, detail="El servicio de precios no está disponible.") from error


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
