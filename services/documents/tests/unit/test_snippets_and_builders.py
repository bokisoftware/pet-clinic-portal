from datetime import date

import pytest
from markupsafe import Markup

from documents.pdf.builders import (
    BUILT_IN,
    FALLBACK_TIMEZONE,
    clinic_zone,
    date_text,
    invoice_context,
    letterhead_with_defaults,
    money,
    parse_instant,
    report_context,
    report_records,
    spec_from_row,
)
from documents.pdf.render import Letterhead
from documents.pdf.snippets import SnippetError, render_snippets, validate_snippet
from tests.factories import billing_invoice, report_data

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
        {"owner": {"name": "<Mia>"}, "vet": {"name": "Ana"}, "pet": {}},
    )
    assert rendered == Markup("&lt;b&gt;Hi&lt;/b&gt; &lt;Mia&gt;<br><br>Ana")
    assert blank == Markup("")
    assert missing == Markup("x")


async def test_plain_snippets_skip_the_template_engine() -> None:
    assert await render_snippets(["Line one\n<i>two</i>", ""], {}) == [
        Markup("Line one<br>&lt;i&gt;two&lt;/i&gt;"),
        Markup(""),
    ]


def test_report_records_group_every_kind() -> None:
    grouped = report_records(report_data()["records"] + [{"kind": "weight", "data": None}])
    assert grouped["visits"] == [{"diagnosis": "Soft tissue sprain", "follow_up": "12 Nov 2026"}]
    assert [m["name"] for m in grouped["medications"]] == ["Meloxicam", "Gabapentin"]
    assert grouped["summaries"] == ["Max has a mild sprain."]
    assert grouped["vaccinations"] == [{"vaccine": "Rabies", "next_due": "2 Nov 2027"}]
    assert grouped["labs"] == [{"test": "ALT", "result": "142 U/L", "range": "10-125", "flag": "High"}]
    assert grouped["imaging"] == [{"title": "X-ray, Front limb", "findings": "No fracture."}]
    assert grouped["procedures"] == [{"procedure": "Bandage", "notes": "Change in 3 days"}]
    assert grouped["weights"] == ["31.2 kg", "None kg"]
    assert grouped["notes"] == ["Calm on the table.", "Allergic to Penicillin: Hives"]


async def test_report_context_uses_clinic_time_and_the_template() -> None:
    context = await report_context(report_data(), BUILT_IN["visit_report"], TODAY)
    assert context["visit"]["when"] == "Monday 2 Nov 2026, 10:30"
    assert context["pet"]["description"] == "Dog, Labrador"
    assert "Max" in str(context["intro"]) and "North Paws" in str(context["intro"])
    assert context["sections"][0] == "reason"
    bare = await report_context(
        {"pet": {"species": "cat"}},
        spec_from_row({"name": "x", "intro": "", "closing": "", "sections": ["notes", "lines"]}),
        TODAY,
    )
    assert bare["visit"]["when"] == "" and bare["pet"]["description"] == "Cat"
    assert bare["sections"] == ["notes"]


async def test_invoice_context_with_and_without_a_payment() -> None:
    paid = await invoice_context(billing_invoice(), report_data(), BUILT_IN["invoice"], TODAY)
    assert paid["invoice"]["total"] == "EUR 60.00"
    assert paid["invoice"]["payment"]["paid_at"] == "3 Nov 2026"
    assert paid["owner"]["name"] == "Mia Walker"
    assert "North Paws" in str(paid["closing"])
    open_invoice = await invoice_context(
        billing_invoice(payment=None, status="issued", issuedAt=None), None, BUILT_IN["invoice"], TODAY
    )
    assert open_invoice["invoice"]["payment"] is None
    assert open_invoice["invoice"]["issued_at"] is None
    assert open_invoice["owner"]["name"] == "Pet owner"


def test_small_helpers() -> None:
    assert money(123456, "EUR") == "EUR 1,234.56"
    assert money(None, "USD") == "USD 0.00"
    assert date_text("not a date") is None
    assert date_text(None) is None
    assert parse_instant("2026-11-02T09:30:00") is not None
    assert parse_instant("nope") is None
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
    assert (await report_context(data, BUILT_IN["visit_report"], TODAY))["visit"]["when"].endswith("09:30")


def test_records_of_unknown_kinds_or_shapes_are_skipped() -> None:
    grouped = report_records(
        [
            {"kind": "visit", "data": {"diagnosis": "Sprain", "medications": ["not a dict"]}},
            {"kind": "telepathy", "data": {"text": "x"}},
            {"kind": "note", "data": "not a dict"},
        ]
    )
    assert grouped["medications"] == [{"name": "", "dosage": "", "days": None}]
    assert grouped["notes"] == [""]
    assert all(key in grouped for key in ("visits", "labs", "imaging", "weights"))
