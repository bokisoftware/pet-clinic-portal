import pytest

from insights.dependencies import can_see_appointment, ensure_clinic_access
from petportal_service.auth import Principal
from petportal_service.errors import ApiError
from tests.factories import CLINIC_ID, OTHER_CLINIC_ID, OWNER_USER_ID, VET_USER_ID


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
    assert owner.can_see(OTHER_CLINIC_ID, OWNER_USER_ID)
    assert not owner.can_see(CLINIC_ID, VET_USER_ID)
    assert vet.can_see(CLINIC_ID, OWNER_USER_ID)
    assert not vet.can_see(OTHER_CLINIC_ID, OWNER_USER_ID)
    assert can_see_appointment(service, OTHER_CLINIC_ID)
    assert not can_see_appointment(owner, CLINIC_ID)


def test_demo_admin_is_held_to_its_clinic_and_gets_not_found_elsewhere() -> None:
    demo_admin = Principal(sub=str(VET_USER_ID), role="admin", clinic_id=CLINIC_ID, demo="demo-session")
    ensure_clinic_access(demo_admin, CLINIC_ID)
    assert can_see_appointment(demo_admin, CLINIC_ID)
    assert not can_see_appointment(demo_admin, OTHER_CLINIC_ID)
    with pytest.raises(ApiError) as caught:
        ensure_clinic_access(demo_admin, OTHER_CLINIC_ID)
    assert caught.value.status == 404
    assert not demo_admin.can_see(OTHER_CLINIC_ID, OWNER_USER_ID)
