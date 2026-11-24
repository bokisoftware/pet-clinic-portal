from tests.factories import (
    APPOINTMENT_ID,
    CLINIC_ID,
    OTHER_CLINIC_ID,
    PET_ID,
    admin,
    appointment_event,
    bearer,
    billing_invoice,
    demo_admin,
    image_bytes,
    owner,
    pet_event,
    report_data,
    vet,
)
from tests.integration.conftest import ApiHarness

BASE = "/api/documents"
INVOICE_ID = "1c000000-0000-4000-8000-000000000001"
TEMPLATE = {
    "kind": "visit_report",
    "name": "Short report",
    "isDefault": True,
    "intro": "Dear {{ owner.name }},",
    "closing": "{{ vet.name }}",
    "sections": ["reason", "visit"],
}


async def test_demo_admin_reads_its_clinic_and_gets_not_found_for_others(api: ApiHarness) -> None:
    await api.project(appointment_event(clinic_name="North Paws"))
    template = await api.client.post(f"{BASE}/clinics/{CLINIC_ID}/templates", headers=vet(), json=TEMPLATE)
    template_id = template.json()["id"]
    elsewhere = demo_admin(OTHER_CLINIC_ID)
    for path in ("letterhead", "templates"):
        assert (
            await api.client.get(f"{BASE}/clinics/{CLINIC_ID}/{path}", headers=demo_admin())
        ).status_code == 200
        other = await api.client.get(f"{BASE}/clinics/{CLINIC_ID}/{path}", headers=elsewhere)
        assert other.status_code == 404
        assert other.json()["code"] == "NOT_FOUND"
        assert (
            await api.client.get(f"{BASE}/clinics/{OTHER_CLINIC_ID}/{path}", headers=admin())
        ).status_code == 200
    assert (
        await api.client.get(f"{BASE}/clinics/{CLINIC_ID}/letterhead/logo", headers=elsewhere)
    ).status_code == 404
    preview = f"{BASE}/templates/{template_id}/preview.pdf"
    assert (await api.client.get(preview, headers=demo_admin())).status_code == 200
    assert (await api.client.get(preview, headers=elsewhere)).status_code == 404


async def test_demo_admin_cannot_change_documents(api: ApiHarness) -> None:
    letterhead = f"{BASE}/clinics/{CLINIC_ID}/letterhead"
    assert (
        await api.client.put(letterhead, headers=demo_admin(), json={"clinicName": "x"})
    ).status_code == 403
    templates = f"{BASE}/clinics/{CLINIC_ID}/templates"
    assert (await api.client.post(templates, headers=demo_admin(), json=TEMPLATE)).status_code == 403
    files = f"{BASE}/pets/{PET_ID}/files"
    upload = await api.client.post(files, headers=demo_admin(), files={"file": ("scan.png", image_bytes())})
    assert upload.status_code == 403


async def test_demo_admin_sees_files_and_pdfs_of_its_clinic_only(api: ApiHarness) -> None:
    await api.project(pet_event())
    await api.project(appointment_event())
    created = await api.client.post(
        f"{BASE}/pets/{PET_ID}/files", headers=owner(), files={"file": ("scan.png", image_bytes())}
    )
    file_id = created.json()["id"]
    elsewhere = demo_admin(OTHER_CLINIC_ID)
    for path in (f"pets/{PET_ID}/files", f"appointments/{APPOINTMENT_ID}/files", f"files/{file_id}/content"):
        assert (await api.client.get(f"{BASE}/{path}", headers=demo_admin())).status_code == 200
        assert (await api.client.get(f"{BASE}/{path}", headers=elsewhere)).status_code == 404
    api.upstreams.json("/api/billing/invoices/", billing_invoice())
    api.upstreams.json("/api/v1/internal/appointments/", report_data())
    pdfs = (f"invoices/{INVOICE_ID}.pdf", f"appointments/{APPOINTMENT_ID}/report.pdf")
    for path in pdfs:
        assert (await api.client.get(f"{BASE}/{path}", headers=demo_admin())).status_code == 200
        assert (await api.client.get(f"{BASE}/{path}", headers=elsewhere)).status_code == 404


async def test_demo_admin_without_a_clinic_is_refused(api: ApiHarness) -> None:
    headers = bearer("admin", clinic_id=None, demo="demo-session")
    response = await api.client.get(f"{BASE}/clinics/{CLINIC_ID}/letterhead", headers=headers)
    assert response.status_code == 403
