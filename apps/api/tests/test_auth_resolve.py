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


def test_suspend_blocks_resolution_and_last_admin_is_protected(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    import ikip_common.db as db
    from ikip_api.auth import get_current_principal
    from ikip_api.governance import get_governance_service
    from ikip_common.auth import Principal
    from ikip_common.db.models import AppUser
    from sqlalchemy import create_engine
    from sqlalchemy.orm import sessionmaker
    from sqlalchemy.pool import StaticPool

    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    AppUser.__table__.create(engine)
    factory = sessionmaker(engine)
    monkeypatch.setattr(db, "make_session_factory", lambda: factory)
    admin = Principal(user_id=uuid.uuid4(), tenant_id=uuid.uuid4(), role=UserRole.admin)
    uid = uuid.uuid4()
    with factory.begin() as session:
        session.add_all(
            [
                AppUser(
                    id=admin.user_id,
                    tenant_id=admin.tenant_id,
                    email="admin@test.org",
                    role=UserRole.admin,
                ),
                AppUser(id=uid, tenant_id=admin.tenant_id, email="tech@test.org"),
            ]
        )
    client = _client()
    audit = MagicMock()
    client.app.dependency_overrides[get_current_principal] = lambda: admin
    client.app.dependency_overrides[get_governance_service] = lambda: audit

    def resolve():
        return client.post(
            "/api/v1/auth/resolve",
            headers={"X-Resolve-Secret": _SECRET},
            json={"email": "tech@test.org"},
        ).json()["access_token"]

    assert resolve()
    assert (
        client.put(
            f"/api/v1/admin/users/{uid}",
            json={"email": "tech@test.org", "account_status": "suspended"},
        ).status_code
        == 200
    )
    assert resolve() is None
    audit.record.assert_called_once()
    path = f"/api/v1/admin/users/{admin.user_id}"
    assert client.put(path, json={"email": "admin@test.org", "role": "manager"}).status_code == 409
    assert client.delete(path).status_code == 409


def test_signup_guard_single_use_and_activation(monkeypatch: pytest.MonkeyPatch) -> None:
    from ikip_api import signup
    from ikip_common.db.models import AppUser, PlatformAuditEvent, Tenant

    client = _client()
    state = "signup-" + str(uuid.uuid4())
    data = {
        "name": "Test Admin",
        "email": "a@work.org",
        "state": state,
        "organization": "Factory",
        "address": "192.0.2.1",
    }
    url = "/api/v1/auth/signup"
    headers = {"X-Resolve-Secret": _SECRET}
    assert client.post(url, json=data).status_code == 403
    assert client.post(url, json=data, headers=headers).status_code == 404
    monkeypatch.setenv("IKIP_SIGNUP_ENABLED", "true")
    store = MagicMock()
    monkeypatch.setattr(signup, "_redis", lambda: store)
    redis = store.__enter__.return_value
    counter = (
        redis.pipeline.return_value.__enter__.return_value.incr.return_value.expire.return_value
    )
    counter.execute.return_value = (1, True)
    session = MagicMock()
    monkeypatch.setattr(signup, "make_session_factory", lambda: lambda: session)
    db = session.__enter__.return_value
    db.scalar.return_value = None
    assert client.post(url, json=data, headers=headers).status_code == 202
    db.add.assert_not_called()
    pending = redis.set.call_args.args[1]
    assert redis.set.call_args.kwargs == {"ex": 600, "nx": True}
    redis.getdel.side_effect = [pending, None, pending, pending]

    def finish(email: str):
        return client.post(
            url + "/complete", headers=headers, json={"email": email, "state": state}
        ).status_code

    assert finish("wrong@work.org") == 409
    assert finish(data["email"]) == 409
    db.add.assert_not_called()
    assert finish(data["email"]) == 204
    tenant, admin, audit = [call.args[0] for call in db.add.call_args_list]
    assert isinstance(tenant, Tenant) and tenant.name == "Factory"
    assert (
        isinstance(admin, AppUser) and admin.role == UserRole.admin and admin.email == data["email"]
    )
    assert isinstance(audit, PlatformAuditEvent)
    db.commit.assert_called_once()
    db.scalar.return_value = uuid.uuid4()
    assert finish(data["email"]) == 409
    db.commit.assert_called_once()
    assert (
        client.post(url, json={**data, "email": "a@mailinator.com"}, headers=headers).status_code
        == 202
    )
    redis.set.assert_called_once()
    counter.execute.return_value = (11, False)
    assert client.post(url, json=data, headers=headers).status_code == 429
