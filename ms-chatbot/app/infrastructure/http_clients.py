import os

import httpx
from fastapi import HTTPException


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
