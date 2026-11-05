import json
import re
from pathlib import Path

import pytest
from jsonschema import Draft202012Validator, FormatChecker

from documents.events.payloads import PetData
from documents.settings import Settings
from petportal_service.envelope import parse_envelope
from petportal_service.logging_setup import JsonFormatter, configure_logging
from tests.factories import CONTRACTS_DIR

pytestmark = pytest.mark.skipif(
    not CONTRACTS_DIR.is_dir(), reason="contracts/events is outside this checkout"
)


def test_pet_example_matches_the_shared_schema_and_parses() -> None:
    document = json.loads((CONTRACTS_DIR / "examples" / "pet.created.json").read_text())
    schema = json.loads((CONTRACTS_DIR / "pet.v1.schema.json").read_text())
    checker = FormatChecker()
    Draft202012Validator(
        json.loads((CONTRACTS_DIR / "envelope.schema.json").read_text()), format_checker=checker
    ).validate(document)
    Draft202012Validator(schema, format_checker=checker).validate(document["data"])
    event = parse_envelope(Path(CONTRACTS_DIR / "examples" / "pet.created.json").read_bytes())
    assert PetData.model_validate(event.data).name == "Max"


def test_settings_and_json_logging(
    monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("JWT_SECRET", "x" * 40)
    monkeypatch.setenv("API_BASE_URL", "http://api.test")
    settings = Settings()
    assert settings.api_base_url == "http://api.test" and settings.kafka_group_id == "documents"
    configure_logging("info")
    import logging

    logging.getLogger("documents.test").info("hello", extra={"fileId": "f1"})
    line = json.loads(capsys.readouterr().out.strip().splitlines()[-1])
    assert line["message"] == "hello" and line["fileId"] == "f1"
    try:
        raise ValueError("boom")
    except ValueError:
        record = logging.LogRecord(
            "x", logging.ERROR, __file__, 1, "failed", None, exc_info=__import__("sys").exc_info()
        )
    assert "boom" in json.loads(JsonFormatter().format(record))["exception"]


def test_committed_openapi_document_is_current() -> None:
    from documents.openapi_export import openapi_document

    committed = Path(__file__).resolve().parents[2] / "openapi.json"
    document = openapi_document()
    assert committed.read_text(encoding="utf-8") == document
    paths = json.loads(document)["paths"]
    for path in (
        "/api/documents/pets/{pet_id}/files",
        "/api/documents/files/{file_id}/preview",
        "/api/documents/clinics/{clinic_id}/letterhead",
        "/api/documents/templates/{template_id}/preview.pdf",
        "/api/documents/invoices/{invoice_id}.pdf",
        "/api/documents/appointments/{appointment_id}/report.pdf",
    ):
        assert path in paths


def test_frontend_schema_names_stay_stable() -> None:
    from documents.openapi_export import openapi_document

    schemas = json.loads(openapi_document())["components"]["schemas"]
    for name in (
        "FileResponse",
        "LetterheadResponse",
        "LetterheadBody",
        "TemplateResponse",
        "TemplateBody",
        "TemplatePatch",
        "TemplateKind",
    ):
        assert name in schemas
    assert schemas["FileResponse"]["title"] == "FileResponse"
    assert "StoredFileResponse" not in schemas
    assert schemas["FileKind"] == {"type": "string", "enum": ["image", "pdf", "dicom"]}


def test_every_operation_has_a_verb_first_camel_case_id() -> None:
    from documents.openapi_export import openapi_document

    document = json.loads(openapi_document())
    ids = [
        operation["operationId"] for methods in document["paths"].values() for operation in methods.values()
    ]
    assert len(ids) == len(set(ids)) == 20
    assert all(
        re.fullmatch(r"(get|list|save|delete|replace|create|upload|update|preview)[A-Z][A-Za-z]+", id_)
        for id_ in ids
    )
    pdf = document["paths"]["/api/documents/invoices/{invoice_id}.pdf"]["get"]["responses"]["200"]["content"]
    assert pdf == {"application/pdf": {"schema": {"type": "string", "format": "binary"}}}


def test_openapi_export_writes_the_file(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    import sys

    from documents.openapi_export import main

    target = tmp_path / "openapi.json"
    monkeypatch.setattr(sys, "argv", ["export", str(target)])
    main()
    assert json.loads(target.read_text())["info"]["title"] == "Pet Portal documents"
