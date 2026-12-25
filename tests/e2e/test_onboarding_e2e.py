"""End-to-end: the live onboarding -> login -> tenant-scoped-access path over HTTP.

Hits a REAL deployment (no mocks): the backend resolver + /me, and optionally the web landing
+ gate. Env-gated so hermetic CI stays green; run it against prod or a preview, e.g.:

    E2E_API_URL=https://ikip.kanmegne.com \
    IKIP_RESOLVE_SECRET=<the box/Vercel shared secret> \
    E2E_USER_EMAIL=kanmegnea@gmail.com \
    E2E_WEB_URL=https://ikip-web.vercel.app \
      uv run pytest tests/e2e -q

This is the automated complement to deploy.yml's public /api/v1/health smoke test.
"""

import os

import httpx
import pytest

_API = os.environ.get("E2E_API_URL")
_SECRET = os.environ.get("IKIP_RESOLVE_SECRET")
_EMAIL = os.environ.get("E2E_USER_EMAIL")
_WEB = os.environ.get("E2E_WEB_URL")

pytestmark = pytest.mark.skipif(
    not (_API and _SECRET and _EMAIL),
    reason="E2E_API_URL / IKIP_RESOLVE_SECRET / E2E_USER_EMAIL not set (live deployment required)",
)


def test_seeded_user_resolves_and_is_tenant_scoped() -> None:
    with httpx.Client(timeout=20) as client:
        r = client.post(
            f"{_API}/api/v1/auth/resolve",
            json={"email": _EMAIL},
            headers={"X-Resolve-Secret": _SECRET},
        )
        assert r.status_code == 200, r.text
        token = r.json().get("access_token")
        assert token, "seeded active user should resolve to a token"

        me = client.get(f"{_API}/api/v1/me", headers={"Authorization": f"Bearer {token}"})
        assert me.status_code == 200
        body = me.json()
        assert body["tenant_id"] and body["role"], body


def test_bad_secret_is_forbidden() -> None:
    with httpx.Client(timeout=20) as client:
        r = client.post(
            f"{_API}/api/v1/auth/resolve",
            json={"email": _EMAIL},
            headers={"X-Resolve-Secret": "wrong"},
        )
        assert r.status_code == 403


def test_unknown_email_gets_no_token() -> None:
    with httpx.Client(timeout=20) as client:
        r = client.post(
            f"{_API}/api/v1/auth/resolve",
            json={"email": "definitely-not-a-user@example.invalid"},
            headers={"X-Resolve-Secret": _SECRET},
        )
        assert r.status_code == 200
        assert r.json().get("access_token") is None


@pytest.mark.skipif(not _WEB, reason="E2E_WEB_URL not set")
def test_landing_public_and_app_gated() -> None:
    with httpx.Client(timeout=20) as client:
        landing = client.get(f"{_WEB}/")
        assert landing.status_code == 200
        assert "IKIP" in landing.text  # landing renders publicly

        gated = client.get(f"{_WEB}/app", follow_redirects=False)
        assert gated.status_code in (301, 302, 307, 308)  # unauthenticated -> login redirect
