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


def test_catalog_reads_available_items_and_filters_inactive_and_unavailable(monkeypatch):
    class Client:
        def __enter__(self): return self
        def __exit__(self, *_args): return False
        def get(self, *_args, **_kwargs):
            return Response({"items": [
                {"id": "a", "disponible": True},
                {"id": "b", "activo": False, "disponible": True},
                {"id": "c", "activo": True, "disponible": False},
            ]})

    monkeypatch.setattr(http_clients.httpx, "Client", lambda **_kwargs: Client())
    assert [item["id"] for item in http_clients.CatalogHttpClient().available_products()] == ["a"]


def test_catalog_http_error_becomes_service_unavailable(monkeypatch):
    class Client:
        def __enter__(self): return self
        def __exit__(self, *_args): return False
        def get(self, *_args, **_kwargs): raise httpx.ConnectError("offline")

    monkeypatch.setattr(http_clients.httpx, "Client", lambda **_kwargs: Client())
    with pytest.raises(HTTPException) as error:
        http_clients.CatalogHttpClient().available_products()
    assert error.value.status_code == 503


def test_catalog_stops_at_page_limit_when_every_page_is_full(monkeypatch):
    class Client:
        calls = 0
        def __enter__(self): return self
        def __exit__(self, *_args): return False
        def get(self, *_args, **_kwargs):
            self.calls += 1
            return Response({"items": [{"id": str(self.calls), "disponible": True}] * 100})

    client = Client()
    monkeypatch.setattr(http_clients.httpx, "Client", lambda **_kwargs: client)
    assert len(http_clients.CatalogHttpClient().available_products()) == 10_000
    assert client.calls == 100


def test_pricing_skips_empty_request_and_forwards_cookie(monkeypatch):
    calls = []
    monkeypatch.setattr(http_clients.httpx, "get", lambda *args, **kwargs: (calls.append((args, kwargs)) or Response({"items": [1]})))
    client = http_clients.PricingHttpClient()
    assert client.quotes([], None) == []
    assert client.quotes(["one", "two"], "sid=x") == [1]
    assert calls[0][1]["headers"] == {"cookie": "sid=x"}


def test_pricing_http_error_becomes_service_unavailable(monkeypatch):
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: (_ for _ in ()).throw(httpx.ConnectError("offline")))
    with pytest.raises(HTTPException) as error:
        http_clients.PricingHttpClient().quotes(["one"], None)
    assert error.value.status_code == 503


@pytest.mark.parametrize("cookie,status,payload,expected", [
    (None, 200, {}, 401),
    ("sid=x", 401, {}, 401),
    ("sid=x", 500, {}, 503),
    ("sid=x", 200, {"roles": ["CUSTOMER"]}, 403),
])
def test_admin_session_rejections(monkeypatch, cookie, status, payload, expected):
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: Response(payload, status))
    with pytest.raises(HTTPException) as error:
        http_clients.SessionHttpClient().require_admin(cookie)
    assert error.value.status_code == expected


def test_session_http_error_and_admin_success(monkeypatch):
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: Response({"roles": ["ADMIN"], "userId": "admin-1"}))
    assert http_clients.SessionHttpClient().require_admin("sid=x") == "admin-1"
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: (_ for _ in ()).throw(httpx.ConnectError("offline")))
    with pytest.raises(HTTPException) as error:
        http_clients.SessionHttpClient().require_admin("sid=x")
    assert error.value.status_code == 503
