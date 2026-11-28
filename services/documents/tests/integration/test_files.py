import io
from datetime import timedelta
from uuid import uuid4

import httpx
from PIL import Image

from tests.factories import (
    APPOINTMENT_ID,
    OTHER_CLINIC_ID,
    OTHER_OWNER_USER_ID,
    PET_ID,
    admin,
    appointment_event,
    bearer,
    dicom_bytes,
    image_bytes,
    owner,
    pdf_bytes,
    pet_event,
    vet,
)
from tests.integration.conftest import ApiHarness

BASE = "/api/documents"


async def known_pet(api: ApiHarness) -> None:
    await api.project(pet_event())
    await api.project(appointment_event())


async def upload(
    api: ApiHarness, headers: dict[str, str], data: bytes, name: str = "scan.png", **form: str
) -> httpx.Response:
    return await api.client.post(
        f"{BASE}/pets/{PET_ID}/files", headers=headers, files={"file": (name, data)}, data=form
    )


async def test_owner_uploads_a_photo_and_both_sides_see_it_with_a_preview(api: ApiHarness) -> None:
    await known_pet(api)
    created = await upload(
        api,
        owner(),
        image_bytes("JPEG"),
        "../Max's paw?.jpg",
        title="Paw",
        appointment_id=str(APPOINTMENT_ID),
    )
    assert created.status_code == 201, created.text
    body = created.json()
    assert body["kind"] == "image" and body["contentType"] == "image/jpeg"
    assert body["filename"] == "Max_s paw_.jpg" and body["title"] == "Paw"
    assert body["uploadedByRole"] == "owner" and body["hasPreview"] is True and body["dicom"] is None
    file_id = body["id"]
    listed = await api.client.get(f"{BASE}/pets/{PET_ID}/files", headers=vet())
    assert [item["id"] for item in listed.json()] == [file_id]
    by_visit = await api.client.get(f"{BASE}/appointments/{APPOINTMENT_ID}/files", headers=owner())
    assert [item["id"] for item in by_visit.json()] == [file_id]
    content = await api.client.get(f"{BASE}/files/{file_id}/content", headers=vet())
    assert content.headers["content-type"] == "image/jpeg"
    assert content.headers["content-disposition"] == 'inline; filename="Max_s paw_.jpg"'
    preview = await api.client.get(f"{BASE}/files/{file_id}/preview", headers=owner())
    thumb = await api.client.get(f"{BASE}/files/{file_id}/thumbnail", headers=admin())
    assert Image.open(io.BytesIO(preview.content)).size == (1600, 800)
    assert Image.open(io.BytesIO(thumb.content)).size == (320, 160)


async def test_dicom_and_pdf_uploads(api: ApiHarness) -> None:
    await known_pet(api)
    dicom = await upload(api, vet(), dicom_bytes(), "chest.dcm")
    assert dicom.json()["dicom"] == {"modality": "DX", "bodyPart": "CHEST", "studyDate": "2026-10-30"}
    assert dicom.json()["uploadedByRole"] == "vet" and dicom.json()["title"] == "chest.dcm"
    api.clock.advance(timedelta(minutes=1))
    pdf = await upload(api, vet(), pdf_bytes(), "referral.pdf")
    assert pdf.json()["kind"] == "pdf" and pdf.json()["hasPreview"] is False
    missing = await api.client.get(f"{BASE}/files/{pdf.json()['id']}/preview", headers=vet())
    assert missing.status_code == 404
    listed = await api.client.get(f"{BASE}/pets/{PET_ID}/files", headers=owner())
    assert [item["filename"] for item in listed.json()] == ["referral.pdf", "chest.dcm"]


async def test_uploads_are_checked(api: ApiHarness) -> None:
    await known_pet(api)
    assert (await upload(api, vet(), b"GIF89a....")).status_code == 415
    assert (await upload(api, vet(), b"")).status_code == 400
    assert (await upload(api, vet(), b"%PDF-1.7\n%broken", "a.pdf")).status_code == 422
    scripted = await upload(api, vet(), pdf_bytes("app.alert('x')"), "a.pdf")
    assert scripted.status_code == 422
    assert "scripts" in scripted.json()["detail"]
    assert (await upload(api, vet(), b"\xff\xd8\xff broken")).status_code == 415
    assert (await upload(api, vet(), image_bytes(), appointment_id=str(uuid4()))).status_code == 400
    assert (await upload(api, admin(), image_bytes())).status_code == 403
    refused = await upload(api, bearer("vet", demo="session-1"), image_bytes())
    assert refused.status_code == 403
    assert refused.json()["detail"] == "For security reasons we don’t allow file uploads in demo mode."  # noqa: RUF001
    assert (await upload(api, vet(OTHER_CLINIC_ID), image_bytes())).status_code == 404
    assert (await upload(api, owner(OTHER_OWNER_USER_ID), image_bytes())).status_code == 404
    unknown = await api.client.post(
        f"{BASE}/pets/{uuid4()}/files", headers=vet(), files={"file": ("a.png", image_bytes())}
    )
    assert unknown.status_code == 404
    huge = await api.client.post(
        f"{BASE}/pets/{PET_ID}/files",
        headers={**vet(), "content-length": str(30 * 1024 * 1024)},
        content=b"x",
    )
    assert huge.status_code == 413
    assert (await api.client.get(f"{BASE}/appointments/{uuid4()}/files", headers=vet())).status_code == 404
    assert (
        await api.client.get(f"{BASE}/pets/{PET_ID}/files", headers=owner(OTHER_OWNER_USER_ID))
    ).status_code == 404


async def test_delete_rules(api: ApiHarness) -> None:
    await known_pet(api)
    by_vet = (await upload(api, vet(), image_bytes())).json()["id"]
    by_owner = (await upload(api, owner(), image_bytes())).json()["id"]
    assert (await api.client.delete(f"{BASE}/files/{by_vet}", headers=owner())).status_code == 403
    assert (
        await api.client.delete(f"{BASE}/files/{by_vet}", headers=vet(OTHER_CLINIC_ID))
    ).status_code == 404
    assert (await api.client.delete(f"{BASE}/files/{by_owner}", headers=owner())).status_code == 204
    assert (await api.client.delete(f"{BASE}/files/{by_vet}", headers=vet())).status_code == 204
    assert (await api.client.get(f"{BASE}/files/{by_vet}/content", headers=vet())).status_code == 404


async def test_a_pet_known_only_from_an_appointment_still_takes_files(api: ApiHarness) -> None:
    await api.project(appointment_event())
    assert (await upload(api, vet(), image_bytes())).status_code == 201


async def test_the_internal_scan_route_answers_for_any_signed_in_caller(api: ApiHarness) -> None:
    clean = await api.client.post("/internal/scan", headers=owner(), content=image_bytes())
    assert clean.status_code == 200
    assert clean.json() == {"verdict": "clean"}
    assert (await api.client.post("/internal/scan", headers=vet(), content=b"")).status_code == 400
    assert (await api.client.post("/internal/scan", content=image_bytes())).status_code == 401
