from types import SimpleNamespace
from typing import Annotated

import jwt
import pytest
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from pydantic import SecretStr

from petportal_service.auth import (
    DEMO_UPLOADS_OFF,
    Principal,
    decode_token,
    refuse_demo_upload,
    require_roles,
    service_token,
)
from petportal_service.errors import ApiError, install_error_handlers
from tests.helpers import CLINIC_ID, JWT_SECRET, OTHER_CLINIC_ID, OWNER_USER_ID, VET_USER_ID, token


def test_valid_token_becomes_principal() -> None:
    principal = decode_token(token("vet"), JWT_SECRET)
    assert principal == Principal(sub=str(VET_USER_ID), role="vet", clinic_id=CLINIC_ID)


def test_service_token_without_clinic() -> None:
    principal = decode_token(token("service", sub="api", clinic_id=None), JWT_SECRET)
    assert principal.role == "service"
    assert principal.clinic_id is None


def test_leeway_accepts_recently_expired_tokens() -> None:
    assert decode_token(token("vet", expires_in=-20), JWT_SECRET).role == "vet"


@pytest.mark.parametrize(
    ("raw", "message"),
    [
        (token("vet", expires_in=-120), "Token expired"),
        (token("vet", secret="another-secret-that-is-long-enough"), "Invalid token"),
        (token("superuser"), "Invalid token"),
        ("not-a-jwt", "Invalid token"),
    ],
)
def test_bad_tokens_are_unauthorized(raw: str, message: str) -> None:
    with pytest.raises(ApiError) as caught:
        decode_token(raw, JWT_SECRET)
    assert caught.value.status == 401
    assert caught.value.message == message


def test_principal_access_rules() -> None:
    vet = Principal(sub=str(VET_USER_ID), role="vet", clinic_id=CLINIC_ID)
    owner = Principal(sub=str(OWNER_USER_ID), role="owner", clinic_id=None)
    admin = Principal(sub="admin", role="admin", clinic_id=None)
    assert vet.is_vet_of(CLINIC_ID)
    assert not vet.is_vet_of(OTHER_CLINIC_ID)
    assert admin.can_read_clinic(OTHER_CLINIC_ID)
    assert owner.can_see(OTHER_CLINIC_ID, OWNER_USER_ID)
    assert not owner.can_see(CLINIC_ID, VET_USER_ID)
    assert vet.can_see(CLINIC_ID, OWNER_USER_ID)
    assert not vet.can_see(OTHER_CLINIC_ID, OWNER_USER_ID)


def test_demo_admin_tokens_are_scoped_to_their_clinic() -> None:
    principal = decode_token(token("admin", demo="session-1"), JWT_SECRET)
    assert principal == Principal(sub=str(VET_USER_ID), role="admin", clinic_id=CLINIC_ID, demo="session-1")
    assert principal.is_demo_admin
    assert principal.can_read_clinic(CLINIC_ID)
    assert not principal.can_read_clinic(OTHER_CLINIC_ID)
    assert principal.can_see(CLINIC_ID, OWNER_USER_ID)
    assert not principal.can_see(OTHER_CLINIC_ID, OWNER_USER_ID)
    assert not principal.is_vet_of(CLINIC_ID)


@pytest.mark.parametrize("demo", ["", " "])
@pytest.mark.parametrize("role", ["admin", "vet", "owner"])
def test_empty_demo_claims_are_invalid_tokens(role: str, demo: str) -> None:
    with pytest.raises(ApiError) as caught:
        decode_token(token(role, demo=demo), JWT_SECRET)
    assert caught.value.status == 401
    assert caught.value.message == "Invalid token"


def test_real_admins_keep_platform_access() -> None:
    real = decode_token(token("admin"), JWT_SECRET)
    assert not real.is_demo_admin
    assert real.can_read_clinic(OTHER_CLINIC_ID)
    assert not decode_token(token("vet", demo="session-1"), JWT_SECRET).is_demo_admin


def test_demo_admin_tokens_need_a_clinic() -> None:
    with pytest.raises(ApiError) as caught:
        decode_token(token("admin", clinic_id=None, demo="session-1"), JWT_SECRET)
    assert caught.value.status == 403


def test_service_tokens_carry_the_given_subject() -> None:
    claims = jwt.decode(
        service_token(JWT_SECRET, 1000, "svc", lifetime=60),
        options={"verify_exp": False},
        key=JWT_SECRET,
        algorithms=["HS256"],
    )
    assert claims == {"sub": "svc", "role": "service", "iat": 1000, "exp": 1060}


def secured_app() -> FastAPI:
    app = FastAPI()
    app.state.runtime = SimpleNamespace(settings=SimpleNamespace(jwt_secret=SecretStr(JWT_SECRET)))
    install_error_handlers(app)

    @app.get("/vets")
    async def vets(principal: Annotated[Principal, Depends(require_roles("vet"))]) -> dict[str, str]:
        return {"sub": principal.sub}

    return app


def test_require_roles_checks_bearer_and_role() -> None:
    client = TestClient(secured_app())
    assert client.get("/vets", headers={"Authorization": f"Bearer {token('vet')}"}).json() == {
        "sub": str(VET_USER_ID)
    }
    missing = client.get("/vets")
    assert missing.status_code == 401
    assert missing.headers["www-authenticate"] == "Bearer"
    owner = client.get("/vets", headers={"Authorization": f"Bearer {token('owner')}"})
    assert owner.status_code == 403
    assert (
        owner.json().items() >= {"code": "FORBIDDEN", "detail": "Role owner cannot use this endpoint"}.items()
    )


def test_null_demo_claims_are_invalid_tokens() -> None:
    forged = jwt.encode(
        {
            "sub": str(VET_USER_ID),
            "role": "admin",
            "clinicId": str(CLINIC_ID),
            "demo": None,
            "exp": 4_102_444_800,
        },
        JWT_SECRET,
        algorithm="HS256",
    )
    with pytest.raises(ApiError) as caught:
        decode_token(forged, JWT_SECRET)
    assert caught.value.status == 401


def test_demo_sessions_may_not_upload() -> None:
    refuse_demo_upload(Principal(sub="u", role="vet", clinic_id=None))
    with pytest.raises(ApiError) as refused:
        refuse_demo_upload(Principal(sub="u", role="vet", clinic_id=None, demo="session-1"))
    assert (refused.value.status, refused.value.message) == (403, DEMO_UPLOADS_OFF)
