"""BFF-only registration. Hold pending requests outside the tenant directory until verified."""

import hashlib
import logging
import os
import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Response
from ikip_common import get_settings
from ikip_common.db import make_session_factory
from ikip_common.db.models import AppUser, PlatformAuditEvent, Tenant, UserRole
from pydantic import BaseModel, ConfigDict, Field
from redis import Redis
from sqlalchemy import func, select, text

log = logging.getLogger(__name__)


def _guard(x_resolve_secret: Annotated[str, Header()] = "") -> None:
    key = get_settings().resolve_secret
    if (
        not key
        or not key.get_secret_value()
        or not secrets.compare_digest(key.get_secret_value(), x_resolve_secret)
    ):
        raise HTTPException(403, "Forbidden")
    if os.getenv("IKIP_SIGNUP_ENABLED") != "true":
        raise HTTPException(404, "Unavailable")


router = APIRouter(prefix="/auth/signup", dependencies=[Depends(_guard)], tags=["auth"])


class Identity(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    state: str = Field(pattern=r"^signup-[a-f0-9-]{36}$")
    email: str = Field(max_length=254, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class Registration(Identity):
    organization: str = Field(min_length=2, max_length=150)
    name: str = Field(min_length=2, max_length=150)
    address: str = Field(min_length=1, max_length=64)


def _key(value: str) -> str:
    return "ikip:signup:" + hashlib.sha256(value.lower().encode()).hexdigest()


def _redis():
    return Redis.from_url(get_settings().redis_url, socket_timeout=3, socket_connect_timeout=3)


@router.post("", status_code=202)
def begin(data: Registration) -> Response:
    log.info("signup.request %s", _key(data.email))
    with _redis() as store:
        for subject, limit in [(data.address, 10), (data.email, 3), ("global", 500)]:
            key = _key(subject)
            with store.pipeline() as pipe:
                count, _ = pipe.incr(key).expire(key, 3600, nx=True).execute()
            if count > limit:
                log.warning("signup.limited %s", key)
                raise HTTPException(429, "Try again later")
        domain = data.email.rsplit("@", 1)[1].lower().rstrip(".")
        denied = {
            "mailinator.com",
            "yopmail.com",
            "guerrillamail.com",
            "10minutemail.com",
            "tempmail.com",
        }
        denied.update(os.getenv("IKIP_SIGNUP_DENY_DOMAINS", "").lower().split(","))
        if any(domain == d or domain.endswith("." + d) for d in denied if d):
            log.info("signup.denied %s", _key(data.email))
        else:
            store.set(_key(data.state), data.model_dump_json(), ex=600, nx=True)
    return Response(status_code=202)


@router.post("/complete", status_code=204)
def complete(identity: Identity) -> Response:
    """Only the BFF may attest to the verified email on the matching OIDC callback."""
    with _redis() as store:
        raw = store.getdel(_key(identity.state))
    if not raw:
        raise HTTPException(409, "Cannot complete registration")
    data = Registration.model_validate_json(raw)
    if data.email.lower() != identity.email.lower():
        log.warning("signup.mismatch %s", _key(data.email))
        raise HTTPException(409, "Cannot complete registration")
    with make_session_factory()() as session:
        # Serialize the short check-and-insert transaction with operator and admin writes.
        session.execute(text("LOCK TABLE tenant, app_user IN SHARE ROW EXCLUSIVE MODE"))
        if session.scalar(
            select(Tenant.id)
            .where(func.lower(func.trim(Tenant.name)) == data.organization.lower())
            .limit(1)
        ) or session.scalar(
            select(AppUser.id).where(func.lower(AppUser.email) == identity.email.lower()).limit(1)
        ):
            log.info("signup.duplicate %s", _key(data.email))
            raise HTTPException(409, "Cannot complete registration")
        tenant = Tenant(name=data.organization)
        session.add(tenant)
        session.flush()
        user = AppUser(tenant_id=tenant.id, email=identity.email, role=UserRole.admin)
        session.add(user)
        session.flush()
        session.add(
            PlatformAuditEvent(
                actor_user_id=user.id,
                target_tenant_id=tenant.id,
                operation="organization.signup",
                event_metadata={"admin_name": data.name},
            )
        )
        session.commit()
    return Response(status_code=204)
