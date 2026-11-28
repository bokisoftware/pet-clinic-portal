from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Annotated, Final, Literal
from uuid import UUID

import jwt
from fastapi import Depends, Request
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel, Field, ValidationError

from petportal_service.errors import forbidden, unauthorized

type Role = Literal["owner", "vet", "admin", "service"]

LEEWAY_SECONDS: Final = 30
SERVICE_TOKEN_LIFETIME_SECONDS: Final = 300
bearer_scheme = HTTPBearer(auto_error=False, scheme_name="bearerAuth", bearerFormat="JWT")


class TokenClaims(BaseModel):
    sub: str
    role: Role
    clinic_id: UUID | None = Field(default=None, alias="clinicId")
    demo: str | None = None


@dataclass(frozen=True, slots=True)
class Principal:
    sub: str
    role: Role
    clinic_id: UUID | None
    demo: str | None = None

    @property
    def is_demo_admin(self) -> bool:
        return self.role == "admin" and self.demo is not None

    def is_vet_of(self, clinic_id: UUID) -> bool:
        return self.role == "vet" and self.clinic_id is not None and self.clinic_id == clinic_id

    def owns(self, owner_user_id: UUID) -> bool:
        return self.role == "owner" and self.sub == str(owner_user_id)

    def can_read_clinic(self, clinic_id: UUID) -> bool:
        if self.is_demo_admin:
            return self.clinic_id == clinic_id
        return self.role == "admin" or self.is_vet_of(clinic_id)

    def can_see(self, clinic_id: UUID, owner_user_id: UUID) -> bool:
        return self.can_read_clinic(clinic_id) or self.owns(owner_user_id)


def decode_token(token: str, secret: str) -> Principal:
    try:
        payload = jwt.decode(
            token,
            key=secret.encode("utf-8"),
            algorithms=["HS256"],
            leeway=LEEWAY_SECONDS,
            options={"require": ["sub", "exp"]},
        )
        claims = TokenClaims.model_validate(payload)
    except jwt.ExpiredSignatureError as error:
        raise unauthorized("Token expired") from error
    except (jwt.InvalidTokenError, ValidationError) as error:
        raise unauthorized("Invalid token") from error
    demo = claims.demo
    if "demo" in payload and payload["demo"] is None:
        raise unauthorized("Invalid token")
    if demo is not None and not demo.strip():
        raise unauthorized("Invalid token")
    if claims.role == "admin" and demo is not None and claims.clinic_id is None:
        raise forbidden("A demo admin token needs a clinicId")
    return Principal(sub=claims.sub, role=claims.role, clinic_id=claims.clinic_id, demo=demo)


def service_token(secret: str, now: int, subject: str, lifetime: int = SERVICE_TOKEN_LIFETIME_SECONDS) -> str:
    claims = {"sub": subject, "role": "service", "iat": now, "exp": now + lifetime}
    return jwt.encode(claims, secret.encode("utf-8"), algorithm="HS256")


def jwt_secret(request: Request) -> str:
    secret: str = request.app.state.runtime.settings.jwt_secret.get_secret_value()
    return secret


async def current_principal(
    request: Request,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(bearer_scheme)],
) -> Principal:
    if credentials is None or credentials.scheme.lower() != "bearer":
        raise unauthorized("Missing bearer token")
    return decode_token(credentials.credentials, jwt_secret(request))


def require_roles(*roles: Role) -> Callable[[Principal], Awaitable[Principal]]:
    allowed = frozenset(roles)

    async def check(principal: Annotated[Principal, Depends(current_principal)]) -> Principal:
        if principal.role not in allowed:
            raise forbidden(f"Role {principal.role} cannot use this endpoint")
        return principal

    return check


DEMO_UPLOADS_OFF: Final = "For security reasons we don’t allow file uploads in demo mode."  # noqa: RUF001


def refuse_demo_upload(principal: Principal) -> None:
    if principal.demo is not None:
        raise forbidden(DEMO_UPLOADS_OFF)
