import time
from typing import Any
from uuid import uuid4

import httpx
import jwt
import pytest

from documents.api.access import ensure_editor, ensure_reader
from documents.api.auth import SERVICE_SUBJECT, documents_service_token
from documents.clients.models import ReportData
from documents.clients.upstream import Upstream
from petportal_service.auth import SERVICE_TOKEN_LIFETIME_SECONDS, Principal, decode_token
from petportal_service.errors import ApiError
from tests.factories import CLINIC_ID, JWT_SECRET, OTHER_CLINIC_ID, OWNER_USER_ID, billing_invoice, token


def test_tokens_decode_into_principals_and_bad_ones_are_rejected() -> None:
    principal = decode_token(token("vet"), JWT_SECRET)
    assert principal.is_vet_of(CLINIC_ID) and principal.can_read_clinic(CLINIC_ID)
    assert not principal.owns(OWNER_USER_ID)
    owner = decode_token(token("owner", sub=OWNER_USER_ID, clinic_id=None), JWT_SECRET)
    assert owner.can_see(CLINIC_ID, OWNER_USER_ID) and not owner.can_read_clinic(CLINIC_ID)
    assert Principal(sub="x", role="admin", clinic_id=None).can_read_clinic(uuid4())
    with pytest.raises(ApiError, match="expired"):
        decode_token(token("vet", expires_in=-120), JWT_SECRET)
    with pytest.raises(ApiError, match="Invalid"):
        decode_token(token("vet", secret="another-secret-that-is-long-enough!!"), JWT_SECRET)


def test_demo_admin_reads_its_clinic_and_gets_not_found_elsewhere() -> None:
    demo_admin = decode_token(token("admin", demo="demo-session"), JWT_SECRET)
    ensure_reader(demo_admin, CLINIC_ID)
    with pytest.raises(ApiError) as hidden:
        ensure_reader(demo_admin, OTHER_CLINIC_ID)
    assert hidden.value.status == 404
    with pytest.raises(ApiError) as refused:
        ensure_editor(demo_admin, CLINIC_ID)
    assert refused.value.status == 403
    vet = decode_token(token("vet"), JWT_SECRET)
    with pytest.raises(ApiError) as forbidden:
        ensure_reader(vet, OTHER_CLINIC_ID)
    assert forbidden.value.status == 403


def test_service_tokens_carry_the_documents_subject() -> None:
    now = int(time.time())
    claims = jwt.decode(documents_service_token(JWT_SECRET, now), JWT_SECRET, algorithms=["HS256"])
    assert claims == {
        "sub": SERVICE_SUBJECT,
        "role": "service",
        "iat": now,
        "exp": now + SERVICE_TOKEN_LIFETIME_SECONDS,
    }


def upstream(handler: Any) -> Upstream:
    return Upstream("http://api/", "http://billing", lambda: "tok", 5, httpx.MockTransport(handler))


async def test_upstream_maps_answers_to_api_errors() -> None:
    seen: list[httpx.Request] = []

    def handler(request: httpx.Request) -> httpx.Response:
        seen.append(request)
        path = request.url.path
        if "invoices" in path:
            return httpx.Response(200, json=billing_invoice())
        if path.endswith("/ok") or "shape" in path:
            return httpx.Response(200, json={"number": "1"})
        if "missing" in path:
            return httpx.Response(404)
        if "list" in path:
            return httpx.Response(200, json=[1])
        if "html" in path:
            return httpx.Response(200, text="<html>maintenance</html>")
        if "broken" in path:
            raise httpx.ConnectError("down")
        return httpx.Response(500)

    client = upstream(handler)
    assert (await client.invoice(uuid4())).number == "INV-2026-0042"
    assert seen[0].headers["authorization"] == "Bearer tok"
    assert seen[0].url.path.startswith("/api/billing/invoices/")
    with pytest.raises(ApiError) as missing:
        await client.get_json("http://x/missing", "invoice")
    assert missing.value.status == 404 and missing.value.message == "Invoice not found"
    for path in ("http://x/list", "http://x/html", "http://x/broken", "http://x/fails"):
        with pytest.raises(ApiError) as failed:
            await client.get_json(path, "appointment")
        assert failed.value.status == 502
    with pytest.raises(ApiError) as unexpected:
        await client.get_model("http://x/shape", "appointment", ReportData)
    assert unexpected.value.status == 502
    with pytest.raises(ApiError):
        await client.report_data(uuid4())
    await client.close()
