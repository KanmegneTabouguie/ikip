"""FastAPI auth wiring (Story 1.6).

- `CurrentPrincipal` — dependency that extracts + validates the bearer token and
  returns a `Principal` (401 on missing/invalid). Authorizes every request and
  binds it to a tenant (authorize-before-retrieve, FR21).
- `require_role(min_role)` — dependency factory for RBAC (403 if under-privileged).
- `POST /api/v1/auth/dev-token` — DEV-ONLY (guarded by AUTH_DEV_LOGIN) token minting
  for local accounts; prod replaces this with Microsoft Entra ID (OIDC) validation.
"""

from __future__ import annotations

import uuid
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, status
from ikip_common import get_settings
from ikip_common.auth import AuthError, Principal, decode_token, encode_token
from ikip_common.db.models import UserRole
from pydantic import BaseModel

router = APIRouter()


def get_current_principal(
    authorization: Annotated[str | None, Header()] = None,
) -> Principal:
    if not authorization or not authorization.lower().startswith("bearer "):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="missing bearer token",
            headers={"WWW-Authenticate": "Bearer"},
        )
    token = authorization.split(" ", 1)[1]
    try:
        return decode_token(token, get_settings().jwt_secret.get_secret_value())
    except AuthError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"invalid token: {e}",
            headers={"WWW-Authenticate": "Bearer"},
        ) from e


CurrentPrincipal = Annotated[Principal, Depends(get_current_principal)]


def require_role(min_role: UserRole):
    """Dependency factory: require at least `min_role` (hierarchy-aware)."""

    def _dep(principal: CurrentPrincipal) -> Principal:
        if not principal.has_role(min_role):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"requires role >= {min_role.value}",
            )
        return principal

    return _dep


def require_platform_operator(principal: CurrentPrincipal) -> Principal:
    """Authorize a cross-tenant operator by immutable IdP subject UUID."""
    configured = {
        value.strip()
        for value in get_settings().platform_operator_user_ids.split(",")
        if value.strip()
    }
    if str(principal.user_id) not in configured:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="requires platform operator capability",
        )
    return principal


# --- dev-only token issuance --------------------------------------------


class DevTokenRequest(BaseModel):
    user_id: uuid.UUID | None = None
    tenant_id: uuid.UUID
    role: UserRole = UserRole.technician


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


@router.post("/auth/dev-token", response_model=TokenResponse, tags=["auth"])
def dev_token(req: DevTokenRequest) -> TokenResponse:
    settings = get_settings()
    if not settings.auth_dev_login:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="dev login disabled")
    principal = Principal(
        user_id=req.user_id or uuid.uuid4(),
        tenant_id=req.tenant_id,
        role=req.role,
    )
    token = encode_token(
        principal,
        settings.jwt_secret.get_secret_value(),
        expires_minutes=settings.jwt_expire_minutes,
    )
    return TokenResponse(access_token=token)


# --- Identity → tenant resolution (the BFF's per-user login path) ------------------------
# The BFF authenticates the user via OIDC (Authentik), then calls this with the user's email
# and a shared secret. We look the email up in `app_user` (the per-tenant user store that org
# admins manage via /admin/users) and mint the backend token with the REAL app_user.id — so the
# frontend operates as that user, in their one org, with their role. A user belongs to exactly
# one organization, so at most one active membership is expected.
class ResolveRequest(BaseModel):
    email: str


class ResolveResponse(BaseModel):
    access_token: str | None = None
    token_type: str = "bearer"


# Web session tokens live longer than the dev 60-min default (re-login on expiry is disruptive).
_RESOLVE_TOKEN_MINUTES = 480


@router.post("/auth/resolve", response_model=ResolveResponse, tags=["auth"])
def resolve_identity(
    req: ResolveRequest,
    x_resolve_secret: Annotated[str | None, Header()] = None,
) -> ResolveResponse:
    from ikip_common.db import make_session_factory
    from ikip_common.db.models import AccountStatus, AppUser
    from sqlalchemy import select

    settings = get_settings()
    configured = settings.resolve_secret.get_secret_value() if settings.resolve_secret else ""
    if not configured or x_resolve_secret != configured:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="forbidden")

    with make_session_factory()() as session:
        user = (
            session.execute(
                select(AppUser)
                .where(
                    AppUser.email == req.email,
                    AppUser.account_status == AccountStatus.active,
                )
                .order_by(AppUser.created_at)
            )
            .scalars()
            .first()
        )

    if user is None:
        return ResolveResponse(access_token=None)  # no active org → BFF returns 403

    token = encode_token(
        Principal(user_id=user.id, tenant_id=user.tenant_id, role=user.role),
        settings.jwt_secret.get_secret_value(),
        expires_minutes=_RESOLVE_TOKEN_MINUTES,
    )
    return ResolveResponse(access_token=token)
