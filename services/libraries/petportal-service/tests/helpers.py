import time
from typing import Any
from uuid import UUID

import jwt

JWT_SECRET = "shared-tests-secret-that-is-long-enough"
CLINIC_ID = UUID("6f1c0a52-1b8e-4f0e-9d39-2c6f4f0e7a01")
OTHER_CLINIC_ID = UUID("6f1c0a52-1b8e-4f0e-9d39-2c6f4f0e7a02")
VET_USER_ID = UUID("6f1c0a52-1b8e-4f0e-9d39-2c6f4f0e7a03")
OWNER_USER_ID = UUID("6f1c0a52-1b8e-4f0e-9d39-2c6f4f0e7a04")
TRACEPARENT = "00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01"
TRACE_ID = 0x4BF92F3577B34DA6A3CE929D0E0E4736
PARENT_SPAN_ID = 0x00F067AA0BA902B7


def token(
    role: str,
    *,
    sub: UUID | str = VET_USER_ID,
    clinic_id: UUID | None = CLINIC_ID,
    secret: str = JWT_SECRET,
    expires_in: int = 900,
    demo: str | None = None,
) -> str:
    issued = int(time.time())
    claims: dict[str, Any] = {"sub": str(sub), "role": role, "iat": issued, "exp": issued + expires_in}
    if clinic_id is not None:
        claims["clinicId"] = str(clinic_id)
    if demo is not None:
        claims["demo"] = demo
    return jwt.encode(claims, secret, algorithm="HS256")
