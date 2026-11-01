import io
from uuid import uuid4

import httpx
from pypdf import PdfReader

from tests.factories import (
    APPOINTMENT_ID,
    CLINIC_ID,
    OTHER_CLINIC_ID,
    OTHER_OWNER_USER_ID,
    billing_invoice,
    owner,
    report_data,
    vet,
)
from tests.integration.conftest import ApiHarness

BASE = "/api/documents"
INVOICE_ID = "1c000000-0000-4000-8000-000000000001"


def text_of(pdf: bytes) -> str:
    return "\n".join(page.extract_text() for page in PdfReader(io.BytesIO(pdf)).pages).lower()


async def test_invoice_pdf_for_its_owner_and_the_clinic(api: ApiHarness) -> None:
    api.upstreams.json("/api/billing/invoices/", billing_invoice())
    api.upstreams.json("/api/v1/internal/appointments/", report_data())
    response = await api.client.get(f"{BASE}/invoices/{INVOICE_ID}.pdf", headers=owner())
    assert response.status_code == 200, response.text
    assert response.headers["content-disposition"] == 'inline; filename="INV-2026-0042.pdf"'
    text = text_of(response.content)
    for expected in (
        "invoice inv-2026-0042",
        "mia walker",
        "eur 60.00",
        "paid eur 60.00 by card",
        "12 birch street",
    ):
        assert expected in text
    billing_call = api.upstreams.requests[0]
    assert billing_call.url.host == "billing.test"
    assert billing_call.headers["authorization"].startswith("Bearer ")
    assert (await api.client.get(f"{BASE}/invoices/{INVOICE_ID}.pdf", headers=vet())).status_code == 200
    assert (
        await api.client.get(f"{BASE}/invoices/{INVOICE_ID}.pdf", headers=owner(OTHER_OWNER_USER_ID))
    ).status_code == 404
    assert (
        await api.client.get(f"{BASE}/invoices/{INVOICE_ID}.pdf", headers=vet(OTHER_CLINIC_ID))
    ).status_code == 404


async def test_invoice_pdf_without_visit_data_and_with_a_chosen_template(api: ApiHarness) -> None:
    api.upstreams.json("/api/billing/invoices/", billing_invoice(payment=None, status="issued"))
    template = await api.client.post(
        f"{BASE}/clinics/{CLINIC_ID}/templates",
        headers=vet(),
        json={
            "kind": "invoice",
            "name": "Plain",
            "closing": "Danke, {{ owner.name }}",
            "sections": ["lines", "payment"],
        },
    )
    response = await api.client.get(
        f"{BASE}/invoices/{INVOICE_ID}.pdf", params={"templateId": template.json()["id"]}, headers=owner()
    )
    text = text_of(response.content)
    assert "please pay eur 60.00" in text and "danke," in text
    wrong = await api.client.get(
        f"{BASE}/invoices/{INVOICE_ID}.pdf", params={"templateId": str(uuid4())}, headers=owner()
    )
    assert wrong.status_code == 404


async def test_visit_report_pdf_uses_the_clinic_default_template(api: ApiHarness) -> None:
    api.upstreams.json("/api/v1/internal/appointments/", report_data())
    await api.client.put(
        f"{BASE}/clinics/{CLINIC_ID}/letterhead",
        headers=vet(),
        json={"clinicName": "North Paws Veterinary Clinic", "footer": "Emergency line +49 30 999"},
    )
    await api.client.post(
        f"{BASE}/clinics/{CLINIC_ID}/templates",
        headers=vet(),
        json={
            "kind": "visit_report",
            "name": "Labs only",
            "isDefault": True,
            "intro": "Results for {{ pet.name }}",
            "sections": ["labs"],
        },
    )
    response = await api.client.get(f"{BASE}/appointments/{APPOINTMENT_ID}/report.pdf", headers=owner())
    assert response.status_code == 200
    assert response.headers["content-disposition"] == 'inline; filename="Visit report Max 2026-11-02.pdf"'
    text = text_of(response.content)
    assert "north paws veterinary clinic" in text and "results for max" in text and "emergency line" in text
    assert "lab results" in text and "medications" not in text
    assert (
        await api.client.get(
            f"{BASE}/appointments/{APPOINTMENT_ID}/report.pdf", headers=owner(OTHER_OWNER_USER_ID)
        )
    ).status_code == 404


async def test_upstream_failures_surface_as_404_or_502(api: ApiHarness) -> None:
    assert (
        await api.client.get(f"{BASE}/appointments/{APPOINTMENT_ID}/report.pdf", headers=vet())
    ).status_code == 404
    api.upstreams.routes["/api/v1/internal/"] = lambda _: httpx.Response(500)
    assert (
        await api.client.get(f"{BASE}/appointments/{APPOINTMENT_ID}/report.pdf", headers=vet())
    ).status_code == 502
    api.upstreams.json("/api/billing/invoices/", billing_invoice(clinicId="not-a-uuid"))
    assert (await api.client.get(f"{BASE}/invoices/{INVOICE_ID}.pdf", headers=vet())).status_code == 502
    api.upstreams.json("/api/billing/invoices/", billing_invoice(appointmentId=None))
    assert (await api.client.get(f"{BASE}/invoices/{INVOICE_ID}.pdf", headers=vet())).status_code == 200
    assert (await api.client.get(f"{BASE}/invoices/{INVOICE_ID}.pdf")).status_code == 401


async def test_report_pdf_for_a_pet_with_a_non_latin_name(api: ApiHarness) -> None:
    data = report_data()
    data["pet"] = {**data["pet"], "name": "Čupko"}
    api.upstreams.json("/api/v1/internal/appointments/", data)
    response = await api.client.get(f"{BASE}/appointments/{APPOINTMENT_ID}/report.pdf", headers=owner())
    assert response.status_code == 200, response.text
    assert response.headers["content-disposition"] == (
        'inline; filename="Visit report Cupko 2026-11-02.pdf"; '
        "filename*=UTF-8''Visit%20report%20%C4%8Cupko%202026-11-02.pdf"
    )


async def test_invoice_pdf_renders_when_the_visit_cannot_be_loaded(api: ApiHarness) -> None:
    api.upstreams.json("/api/billing/invoices/", billing_invoice())
    api.upstreams.routes["/api/v1/internal/"] = lambda _: httpx.Response(500)
    response = await api.client.get(f"{BASE}/invoices/{INVOICE_ID}.pdf", headers=owner())
    assert response.status_code == 200
    assert "invoice inv-2026-0042" in text_of(response.content)


async def test_template_snippets_have_a_total_render_limit(api: ApiHarness) -> None:
    templates = f"{BASE}/clinics/{CLINIC_ID}/templates"
    report = {"kind": "visit_report", "name": "Heavy", "isDefault": True, "sections": ["reason"]}
    loops = (
        "{% for a in range(99999) %}{% for b in range(99999) %}{% for c in range(99999) %}"
        "{% endfor %}{% endfor %}{% endfor %}"
    )
    rejected = await api.client.post(templates, headers=vet(), json={**report, "intro": loops})
    assert rejected.status_code == 400
    assert rejected.json()["error"]["message"] == "intro: The intro or closing takes too long to render"
    huge = await api.client.post(templates, headers=vet(), json={**report, "closing": "{{ 'x' * 99999 }}"})
    assert huge.status_code == 400
    assert "more than 20000 characters" in huge.json()["error"]["message"]
    data_dependent = "{% if clinic.name|length > 6 %}{{ 'x' * 99999 }}{% endif %}"
    saved = await api.client.post(templates, headers=vet(), json={**report, "intro": data_dependent})
    assert saved.status_code == 201
    api.upstreams.json("/api/v1/internal/appointments/", report_data())
    response = await api.client.get(f"{BASE}/appointments/{APPOINTMENT_ID}/report.pdf", headers=vet())
    assert response.status_code == 422
    assert response.json()["error"]["code"] == "UNPROCESSABLE"
