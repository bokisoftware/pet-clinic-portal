from uuid import uuid4

from tests.factories import CLINIC_ID, OTHER_CLINIC_ID, admin, appointment_event, image_bytes, owner, vet
from tests.integration.conftest import ApiHarness

BASE = "/api/documents"
LETTERHEAD = f"{BASE}/clinics/{CLINIC_ID}/letterhead"
TEMPLATES = f"{BASE}/clinics/{CLINIC_ID}/templates"


async def test_letterhead_defaults_save_and_logo(api: ApiHarness) -> None:
    first = await api.client.get(LETTERHEAD, headers=vet())
    assert first.json() == {
        "clinicName": "Clinic",
        "addressLines": [],
        "phone": "",
        "email": "",
        "website": "",
        "accentColor": "#1f6b62",
        "footer": "",
        "hasLogo": False,
    }
    await api.project(appointment_event(clinic_name="North Paws"))
    assert (await api.client.get(LETTERHEAD, headers=admin())).json()["clinicName"] == "North Paws"
    early_logo = await api.client.put(
        f"{LETTERHEAD}/logo", headers=vet(), files={"file": ("l.png", image_bytes())}
    )
    assert early_logo.status_code == 404
    body = {
        "clinicName": " North Paws Veterinary Clinic ",
        "addressLines": ["12 Birch Street", "", "Berlin"],
        "phone": "+49 30 1",
        "email": "hello@northpaws.test",
        "website": "northpaws.test",
        "accentColor": "#AA3355",
        "footer": "Open Monday to Friday",
    }
    saved = await api.client.put(LETTERHEAD, headers=vet(), json=body)
    assert saved.status_code == 200
    assert saved.json()["clinicName"] == "North Paws Veterinary Clinic"
    assert saved.json()["addressLines"] == ["12 Birch Street", "Berlin"]
    assert saved.json()["accentColor"] == "#aa3355"
    logo = await api.client.put(
        f"{LETTERHEAD}/logo", headers=vet(), files={"file": ("l.png", image_bytes("PNG", (60, 30)))}
    )
    assert logo.json()["hasLogo"] is True
    image = await api.client.get(f"{LETTERHEAD}/logo", headers=vet())
    assert image.headers["content-type"] == "image/png"
    assert (
        await api.client.put(f"{LETTERHEAD}/logo", headers=vet(), files={"file": ("l.pdf", b"%PDF-1.7")})
    ).status_code == 415
    too_big = await api.client.put(
        f"{LETTERHEAD}/logo", headers={**vet(), "content-length": str(3 * 1024 * 1024)}, content=b"x"
    )
    assert too_big.status_code == 413
    assert (await api.client.delete(f"{LETTERHEAD}/logo", headers=vet())).status_code == 204
    assert (await api.client.get(f"{LETTERHEAD}/logo", headers=vet())).status_code == 404
    assert (
        await api.client.delete(f"{BASE}/clinics/{uuid4()}/letterhead/logo", headers=vet())
    ).status_code == 403


async def test_letterhead_permissions_and_validation(api: ApiHarness) -> None:
    assert (await api.client.get(LETTERHEAD, headers=vet(OTHER_CLINIC_ID))).status_code == 403
    assert (await api.client.get(LETTERHEAD, headers=owner())).status_code == 403
    assert (await api.client.put(LETTERHEAD, headers=admin(), json={"clinicName": "x"})).status_code == 403
    bad = await api.client.put(LETTERHEAD, headers=vet(), json={"clinicName": "x", "accentColor": "red"})
    assert bad.status_code == 400 and "accentColor" in bad.json()["error"]["message"]


async def test_templates_one_default_per_kind_and_validation(api: ApiHarness) -> None:
    report = {
        "kind": "visit_report",
        "name": "Short report",
        "isDefault": True,
        "intro": "Dear {{ owner.name }},",
        "closing": "{{ vet.name }}",
        "sections": ["reason", "visit", "medications"],
    }
    first = await api.client.post(TEMPLATES, headers=vet(), json=report)
    assert first.status_code == 201 and first.json()["isDefault"] is True
    second = await api.client.post(TEMPLATES, headers=vet(), json={**report, "name": "Long report"})
    listed = (await api.client.get(TEMPLATES, headers=admin())).json()
    assert [(t["name"], t["isDefault"]) for t in listed] == [("Long report", True), ("Short report", False)]
    patched = await api.client.patch(
        f"{BASE}/templates/{first.json()['id']}",
        headers=vet(),
        json={"isDefault": True, "sections": ["notes"]},
    )
    assert patched.json()["isDefault"] is True and patched.json()["sections"] == ["notes"]
    listed = (await api.client.get(TEMPLATES, headers=vet())).json()
    assert [t["isDefault"] for t in listed if t["name"] == "Long report"] == [False]
    for bad in (
        {**report, "intro": "{{ owner.name "},
        {**report, "closing": "{{ password }}"},
        {**report, "sections": ["lines"]},
        {**report, "sections": ["notes", "notes"]},
        {**report, "kind": "letter"},
    ):
        assert (await api.client.post(TEMPLATES, headers=vet(), json=bad)).status_code == 400
    assert (
        await api.client.patch(
            f"{BASE}/templates/{first.json()['id']}", headers=vet(), json={"intro": "{% for %}"}
        )
    ).status_code == 400
    assert (await api.client.post(TEMPLATES, headers=vet(OTHER_CLINIC_ID), json=report)).status_code == 403
    assert (
        await api.client.patch(
            f"{BASE}/templates/{first.json()['id']}", headers=vet(OTHER_CLINIC_ID), json={"name": "x"}
        )
    ).status_code == 404
    assert (
        await api.client.patch(f"{BASE}/templates/{uuid4()}", headers=vet(), json={"name": "x"})
    ).status_code == 404
    assert (
        await api.client.delete(f"{BASE}/templates/{second.json()['id']}", headers=admin())
    ).status_code == 403
    assert (
        await api.client.delete(f"{BASE}/templates/{second.json()['id']}", headers=vet())
    ).status_code == 204
    assert len((await api.client.get(TEMPLATES, headers=vet())).json()) == 1


async def test_template_previews_render_sample_pdfs(api: ApiHarness) -> None:
    report = await api.client.post(
        TEMPLATES, headers=vet(), json={"kind": "visit_report", "name": "R", "sections": ["visit", "labs"]}
    )
    invoice = await api.client.post(
        TEMPLATES,
        headers=vet(),
        json={"kind": "invoice", "name": "I", "intro": "For {{ pet.name }}", "sections": ["lines"]},
    )
    for created in (report, invoice):
        preview = await api.client.get(f"{BASE}/templates/{created.json()['id']}/preview.pdf", headers=vet())
        assert preview.status_code == 200
        assert preview.headers["content-type"] == "application/pdf"
        assert preview.content.startswith(b"%PDF-")
        assert preview.headers["content-disposition"].startswith('inline; filename="')
