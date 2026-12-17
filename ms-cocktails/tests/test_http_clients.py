import httpx
import pytest
from fastapi import HTTPException

from app.infrastructure import http_clients


class Response:
    def __init__(self, payload=None, status=200):
        self.payload = payload or {}
        self.status_code = status
        self.is_success = 200 <= status < 300

    def raise_for_status(self):
        if not self.is_success:
            raise httpx.HTTPStatusError("failed", request=httpx.Request("GET", "http://test"), response=httpx.Response(self.status_code))

    def json(self):
        return self.payload


def test_catalog_validates_each_requested_product(monkeypatch):
    ids = []

    class Client:
        def __enter__(self): return self
        def __exit__(self, *_args): return False
        def get(self, url):
            ids.append(url.rsplit("/", 1)[-1])
            return Response()

    monkeypatch.setattr(http_clients.httpx, "Client", lambda **_kwargs: Client())
    assert http_clients.CatalogHttpClient().validate_products(["a", "b"]) is None
    assert ids == ["a", "b"]


def test_catalog_maps_not_found_and_transport_errors(monkeypatch):
    class Client:
        def __init__(self, error): self.error = error
        def __enter__(self): return self
        def __exit__(self, *_args): return False
        def get(self, *_args):
            if self.error == "network": raise httpx.ConnectError("offline")
            return Response(status=404)

    monkeypatch.setattr(http_clients.httpx, "Client", lambda **_kwargs: Client("missing"))
    with pytest.raises(HTTPException) as error:
        http_clients.CatalogHttpClient().validate_products(["bad"])
    assert error.value.status_code == 422
    monkeypatch.setattr(http_clients.httpx, "Client", lambda **_kwargs: Client("network"))
    with pytest.raises(HTTPException) as error:
        http_clients.CatalogHttpClient().validate_products(["a"])
    assert error.value.status_code == 503


@pytest.mark.parametrize("payload", [
    {"items": [{"nombre": "Ron", "id": "1"}, {"nombre": "Gin", "id": "2"}]},
    [{"nombre": "Ron", "id": "1"}, {"nombre": "Gin", "id": "2"}],
])
def test_catalog_maps_requested_names_from_object_or_list_response(monkeypatch, payload):
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: Response(payload))
    assert http_clients.CatalogHttpClient().product_ids_by_name(["RON"]) == {"Ron": "1"}


def test_catalog_seed_lookup_skips_products_without_ids_and_maps_http_errors(monkeypatch):
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: Response([
        {"nombre": "Ron"}, {"nombre": "Gin", "id": "2"}, {"nombre": "Other", "id": "3"},
    ]))
    assert http_clients.CatalogHttpClient().product_ids_by_name(["ron", "gin"]) == {"Gin": "2"}
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: (_ for _ in ()).throw(httpx.ConnectError("offline")))
    with pytest.raises(RuntimeError, match="catálogo"):
        http_clients.CatalogHttpClient().product_ids_by_name(["ron"])


@pytest.mark.parametrize("cookie,status,payload,expected", [
    (None, 200, {}, 401), ("sid=x", 401, {}, 401), ("sid=x", 500, {}, 503),
    ("sid=x", 200, {"roles": []}, 403),
])
def test_session_admin_rejections(monkeypatch, cookie, status, payload, expected):
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: Response(payload, status))
    with pytest.raises(HTTPException) as error:
        http_clients.SessionHttpClient().require_admin(cookie)
    assert error.value.status_code == expected


def test_session_admin_transport_error_and_success(monkeypatch):
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: Response({"roles": ["ADMIN"], "userId": "admin"}))
    assert http_clients.SessionHttpClient().require_admin("sid=x") == "admin"
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: (_ for _ in ()).throw(httpx.ConnectError("offline")))
    with pytest.raises(HTTPException) as error:
        http_clients.SessionHttpClient().require_admin("sid=x")
    assert error.value.status_code == 503
