"""Identity -> tenant resolution contract (the BFF per-user login path).

Hermetic: the DB session is mocked (like the other apps/ contract tests), so this runs in
the `validate` CI with no database. Covers the shared-secret guard, the unknown-user path,
the mint-for-active-user path, and the response contract the BFF (lib/resolver.ts) depends on.
"""

import types
import uuid
from unittest.mock import MagicMock

import pytest
from fastapi.testclient import TestClient
from ikip_common.auth import decode_token
from ikip_common.db.models import UserRole

_SECRET = "resolve-secret-0123456789abcdef"
_JWT = "unit-test-secret-0123456789abcdef0123"
_ENV = {
    "DATABASE_URL": "postgresql://u:p@host/db",
    "R2_ACCOUNT_ID": "acct",
    "R2_ENDPOINT": "https://acct.r2.cloudflarestorage.com",
    "R2_BUCKET": "ikip-test",
    "R2_ACCESS_KEY_ID": "ak",
    "R2_SECRET_ACCESS_KEY": "sk",
    "REDIS_URL": "redis://localhost:6379/0",
    "JWT_SECRET": _JWT,
    "IKIP_RESOLVE_SECRET": _SECRET,
}


@pytest.fixture(autouse=True)
def _env(monkeypatch: pytest.MonkeyPatch) -> None:
    for key, value in _ENV.items():
        monkeypatch.setenv(key, value)
    from ikip_common.config import get_settings

    get_settings.cache_clear()


def _patch_session(monkeypatch: pytest.MonkeyPatch, user: object | None) -> None:
    """Mock ikip_common.db.make_session_factory so the endpoint's query returns `user`."""
    session = MagicMock()
    session.execute.return_value.scalars.return_value.first.return_value = user
    cm = MagicMock()
    cm.__enter__.return_value = session
    cm.__exit__.return_value = False
    import ikip_common.db as db

    monkeypatch.setattr(
        db, "make_session_factory", MagicMock(return_value=MagicMock(return_value=cm))
    )


def _client() -> TestClient:
    from ikip_api.main import create_app

    return TestClient(create_app())


def test_resolve_rejects_missing_secret() -> None:
    assert _client().post("/api/v1/auth/resolve", json={"email": "a@b.com"}).status_code == 403


def test_resolve_rejects_wrong_secret() -> None:
    resp = _client().post(
        "/api/v1/auth/resolve",
        headers={"X-Resolve-Secret": "nope"},
        json={"email": "a@b.com"},
    )
    assert resp.status_code == 403


def test_resolve_unknown_user_returns_no_token(monkeypatch: pytest.MonkeyPatch) -> None:
    _patch_session(monkeypatch, None)
    resp = _client().post(
        "/api/v1/auth/resolve",
        headers={"X-Resolve-Secret": _SECRET},
        json={"email": "nobody@example.com"},
    )
    assert resp.status_code == 200
    body = resp.json()
    # Contract: both keys always present; no token when there's no active membership.
    assert set(body) == {"access_token", "token_type"}
    assert body["access_token"] is None


def test_resolve_active_user_mints_token_for_that_principal(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    user = types.SimpleNamespace(id=uuid.uuid4(), tenant_id=uuid.uuid4(), role=UserRole.admin)
    _patch_session(monkeypatch, user)
    resp = _client().post(
        "/api/v1/auth/resolve",
        headers={"X-Resolve-Secret": _SECRET},
        json={"email": "admin@acme.com"},
    )
    assert resp.status_code == 200
    token = resp.json()["access_token"]
    assert token
    # The minted token carries the REAL app_user.id / tenant / role (stateless backend auth).
    principal = decode_token(token, _JWT)
    assert principal.user_id == user.id
    assert principal.tenant_id == user.tenant_id
    assert principal.role == UserRole.admin
