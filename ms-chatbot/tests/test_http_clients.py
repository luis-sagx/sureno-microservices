import httpx
import pytest
from fastapi import HTTPException

from app.infrastructure import http_clients


class Response:
    def __init__(self, payload=None, status=200):
        self.payload = payload or {}
        self.status_code = status
        self.is_success = 200 <= status < 300

    def json(self): return self.payload


@pytest.mark.parametrize("cookie,status,payload,expected", [
    (None, 200, {}, 401), ("sid=x", 401, {}, 401), ("sid=x", 500, {}, 503),
    ("sid=x", 200, {"roles": ["CUSTOMER"]}, 403),
])
def test_session_admin_rejections(monkeypatch, cookie, status, payload, expected):
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: Response(payload, status))
    with pytest.raises(HTTPException) as error:
        http_clients.SessionHttpClient().require_admin(cookie)
    assert error.value.status_code == expected


def test_session_admin_success_transport_error_and_missing_user_id(monkeypatch):
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: Response({"roles": ["ADMIN"], "userId": "admin"}))
    assert http_clients.SessionHttpClient().require_admin("sid=x") == "admin"
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: Response({"roles": ["ADMIN"]}))
    assert http_clients.SessionHttpClient().require_admin("sid=x") == ""
    monkeypatch.setattr(http_clients.httpx, "get", lambda *_args, **_kwargs: (_ for _ in ()).throw(httpx.ConnectError("offline")))
    with pytest.raises(HTTPException) as error:
        http_clients.SessionHttpClient().require_admin("sid=x")
    assert error.value.status_code == 503
