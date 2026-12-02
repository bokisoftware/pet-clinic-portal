from datetime import date
from typing import get_args

import pytest
from markupsafe import Markup
from pydantic import ValidationError

from documents.pdfs.builders import (
    BUILT_IN,
    FALLBACK_TIMEZONE,
    TemplateSpec,
    clinic_zone,
    date_text,
    letterhead_with_defaults,
    money,
    spec_of,
)
from documents.pdfs.invoice import invoice_context
from documents.pdfs.render import Letterhead
from documents.pdfs.report import (
    ImagingLine,
    LabLine,
    ProcedureLine,
    VaccinationLine,
    VisitLine,
    report_context,
    report_records,
)
from documents.pdfs.snippets import SnippetError, render_snippets, validate_snippet
from documents.upstream.schemas import ReportData, ReportRecord
from petportal_service.contracts.records import RecordKind
from tests.factories import report_data, typed_invoice, typed_report

TODAY = date(2026, 11, 2)


def test_valid_snippets_pass_and_bad_ones_name_the_problem() -> None:
    validate_snippet("Thanks for bringing {{ pet.name }} to {{ clinic.name }} on {{ date }}.")
    with pytest.raises(SnippetError, match="Line 1"):
        validate_snippet("{{ pet.name ")
    with pytest.raises(SnippetError, match="Unknown placeholder secrets"):
        validate_snippet("{{ secrets }}")
    with pytest.raises(SnippetError, match="under 2000"):
        validate_snippet("x" * 2001)


async def test_snippets_escape_html_and_keep_line_breaks() -> None:
    rendered, blank, missing = await render_snippets(
        ["<b>Hi</b> {{ owner.name }}\n\n{{ vet.name }}", "   ", "{{ pet.missing }}x"],
        {"owner": {"name": "<Mia>"}, "vet": {"name": "Ann"}, "pet": {}},
    )
    assert rendered == Markup("&lt;b&gt;Hi&lt;/b&gt; &lt;Mia&gt;<br><br>Ann")
    assert blank == Markup("")
    assert missing == Markup("x")


async def test_plain_snippets_skip_the_template_engine() -> None:
    assert await render_snippets(["Line one\n<i>two</i>", ""], {}) == [
        Markup("Line one<br>&lt;i&gt;two&lt;/i&gt;"),
        Markup(""),
    ]


def test_report_records_group_every_kind() -> None:
    grouped = report_records(typed_report().records)
    assert grouped.visits == [VisitLine(diagnosis="Soft tissue sprain", follow_up="12 Nov 2026")]
    assert [line.name for line in grouped.medications] == ["Meloxicam", "Gabapentin"]
    assert grouped.summaries == ["Max has a mild sprain."]
    assert grouped.vaccinations == [VaccinationLine(vaccine="Rabies", next_due="2 Nov 2027")]
    assert grouped.labs == [LabLine(test="ALT", result="142 U/L", range="10-125", flag="High")]
    assert grouped.imaging == [ImagingLine(title="X-ray, Front limb", findings="No fracture.")]
    assert grouped.procedures == [ProcedureLine(procedure="Bandage", notes="Change in 3 days")]
    assert grouped.weights == ["31.2 kg"]
    assert grouped.notes == ["Calm on the table.", "Allergic to Penicillin: Hives"]


def test_every_record_kind_has_a_report_model() -> None:
    variants = get_args(get_args(ReportRecord.__value__)[0])
    kinds = {get_args(variant.model_fields["kind"].annotation)[0] for variant in variants}
    assert kinds == set(get_args(RecordKind.__value__))


def test_records_of_unknown_kinds_or_shapes_are_rejected_at_the_edge() -> None:
    with pytest.raises(ValidationError):
        typed_report(records=[{"kind": "telepathy", "occurredAt": "2026-11-02T09:40:00Z", "data": {}}])
    with pytest.raises(ValidationError):
        typed_report(records=[{"kind": "note", "occurredAt": "2026-11-02T09:40:00Z", "data": "not a dict"}])


async def test_report_context_uses_clinic_time_and_the_template() -> None:
    context = await report_context(typed_report(), BUILT_IN["visit_report"], TODAY)
    assert context["visit"]["when"] == "Monday 2 Nov 2026, 10:30"
    assert context["pet"]["description"] == "Dog, Labrador"
    assert str(context["intro"]) == "Thank you for bringing Max in today."
    assert context["sections"][0] == "reason"
    data = report_data()
    data["pet"] = {**data["pet"], "species": "cat", "breed": None}
    bare = await report_context(
        ReportData.model_validate(data),
        spec_of(TemplateSpec(name="x", intro="", closing="", sections=("notes", "lines"))),
        TODAY,
    )
    assert bare["pet"]["description"] == "Cat"
    assert bare["sections"] == ["notes"]


async def test_invoice_context_with_and_without_a_payment() -> None:
    paid = await invoice_context(typed_invoice(), typed_report(), BUILT_IN["invoice"], TODAY)
    assert paid["invoice"]["total"] == "EUR 60.00"
    assert paid["invoice"]["payment"]["paid_at"] == "3 Nov 2026"
    assert paid["owner"]["name"] == "Mia Walker"
    assert str(paid["closing"]) == "Questions about this invoice? Message us in Pet Portal."
    open_invoice = await invoice_context(
        typed_invoice(payment=None, status="issued", issuedAt=None), None, BUILT_IN["invoice"], TODAY
    )
    assert open_invoice["invoice"]["payment"] is None
    assert open_invoice["invoice"]["issued_at"] is None
    assert open_invoice["owner"]["name"] == "Pet owner"


def test_small_helpers() -> None:
    assert money(123456, "EUR") == "EUR 1,234.56"
    assert money(0, "USD") == "USD 0.00"
    assert date_text(None) is None
    assert date_text(date(2026, 3, 5)) == "5 Mar 2026"
    saved = Letterhead(clinic_name="Saved")
    assert letterhead_with_defaults(saved, "x", "y") is saved
    derived = letterhead_with_defaults(None, "North Paws", "12 Birch Street, Berlin, , DE")
    assert derived.address_lines == ["12 Birch Street", "Berlin", "DE"]


async def test_unknown_clinic_timezones_fall_back_to_utc() -> None:
    assert str(clinic_zone("Mars/Olympus")) == FALLBACK_TIMEZONE
    assert str(clinic_zone("")) == FALLBACK_TIMEZONE
    assert str(clinic_zone("Europe/Belgrade")) == "Europe/Belgrade"
    data = report_data()
    data["clinic"] = {**data["clinic"], "timezone": "Mars/Olympus"}
    context = await report_context(ReportData.model_validate(data), BUILT_IN["visit_report"], TODAY)
    assert context["visit"]["when"].endswith("09:30")
