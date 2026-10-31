import pytest

from insights.api.access import can_see_appointment, can_see_pet, ensure_clinic_access
from insights.api.auth import Principal, decode_token
from insights.api.errors import ApiError
from tests.factories import CLINIC_ID, JWT_SECRET, OTHER_CLINIC_ID, OWNER_USER_ID, VET_USER_ID, token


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


def test_clinic_and_pet_access_rules() -> None:
    vet = Principal(sub=str(VET_USER_ID), role="vet", clinic_id=CLINIC_ID)
    owner = Principal(sub=str(OWNER_USER_ID), role="owner", clinic_id=CLINIC_ID)
    admin = Principal(sub="admin", role="admin", clinic_id=None)
    service = Principal(sub="api", role="service", clinic_id=None)
    ensure_clinic_access(vet, CLINIC_ID)
    ensure_clinic_access(admin, OTHER_CLINIC_ID)
    with pytest.raises(ApiError) as caught:
        ensure_clinic_access(vet, OTHER_CLINIC_ID)
    assert caught.value.status == 403
    assert can_see_pet(owner, OTHER_CLINIC_ID, OWNER_USER_ID)
    assert not can_see_pet(owner, CLINIC_ID, VET_USER_ID)
    assert can_see_pet(vet, CLINIC_ID, OWNER_USER_ID)
    assert not can_see_pet(vet, OTHER_CLINIC_ID, OWNER_USER_ID)
    assert can_see_appointment(service, OTHER_CLINIC_ID)
    assert not can_see_appointment(owner, CLINIC_ID)
