"""Onboarding -> identity-resolution data contract (integration, real Postgres).

Exercises, against a real DB, the query the backend resolver (`POST /api/v1/auth/resolve`)
relies on: given an email, return the user's single ACTIVE membership (tenant + role). This is
how an org's users (seeded by `platform.create_organization`, then managed via `/admin/users`)
become resolvable at login.

Runs against `TEST_DATABASE_URL` (CI: an ephemeral Neon branch; db-tests.yml). Skipped when
unset, so `uv run pytest` stays green with no DB. Data is flushed + rolled back, schema is
created/dropped per module, so the target DB is left clean.
"""

import os

import pytest
from ikip_common.db.base import Base
from ikip_common.db.models import AccountStatus, AppUser, Tenant, UserRole
from sqlalchemy import create_engine, select
from sqlalchemy.orm import Session

_TEST_URL = os.environ.get("TEST_DATABASE_URL")
pytestmark = pytest.mark.skipif(
    not _TEST_URL, reason="TEST_DATABASE_URL not set (ephemeral test DB required)"
)


@pytest.fixture(scope="module")
def engine():
    url = _TEST_URL
    if url and url.startswith("postgresql://"):
        url = url.replace("postgresql://", "postgresql+psycopg://", 1)
    eng = create_engine(url)
    Base.metadata.create_all(eng)
    yield eng
    Base.metadata.drop_all(eng)


@pytest.fixture
def session(engine):
    with Session(engine) as s:
        yield s
        s.rollback()


def _resolve(session: Session, email: str) -> AppUser | None:
    """The exact query the resolver endpoint runs (keep in sync with ikip_api.auth)."""
    return (
        session.execute(
            select(AppUser)
            .where(AppUser.email == email, AppUser.account_status == AccountStatus.active)
            .order_by(AppUser.created_at)
        )
        .scalars()
        .first()
    )


def _onboard(session: Session, name: str, admin_email: str) -> Tenant:
    """Mirror platform.create_organization: a new tenant + its first active admin user."""
    tenant = Tenant(name=name)
    session.add(tenant)
    session.flush()
    session.add(
        AppUser(
            tenant_id=tenant.id,
            email=admin_email,
            role=UserRole.admin,
            account_status=AccountStatus.active,
        )
    )
    session.flush()
    return tenant


def test_seeded_admin_resolves_to_their_org_and_role(session: Session) -> None:
    tenant = _onboard(session, "Acme Industrial", "admin@acme.com")
    user = _resolve(session, "admin@acme.com")
    assert user is not None
    assert user.tenant_id == tenant.id
    assert user.role is UserRole.admin


def test_unknown_email_resolves_to_nothing(session: Session) -> None:
    _onboard(session, "Acme", "admin@acme.com")
    assert _resolve(session, "stranger@example.com") is None


def test_suspended_user_is_not_resolvable(session: Session) -> None:
    tenant = Tenant(name="Beta Corp")
    session.add(tenant)
    session.flush()
    session.add(
        AppUser(
            tenant_id=tenant.id,
            email="left@beta.com",
            role=UserRole.technician,
            account_status=AccountStatus.suspended,
        )
    )
    session.flush()
    assert _resolve(session, "left@beta.com") is None


def test_two_orgs_isolate_their_users(session: Session) -> None:
    a = _onboard(session, "Org A", "admin@a.com")
    b = _onboard(session, "Org B", "admin@b.com")
    assert _resolve(session, "admin@a.com").tenant_id == a.id
    assert _resolve(session, "admin@b.com").tenant_id == b.id
