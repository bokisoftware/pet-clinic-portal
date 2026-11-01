import json
from pathlib import Path

import pytest
from openpyxl import Workbook

from meddata.cli import main
from meddata.convert import SHEET, SOURCE_URL, items, medications, read_workbook, text

HEADER = (
    "VMDProductNo",
    "Name",
    "MAHolder",
    "Distributors",
    "ActiveSubstances",
    "ControlledDrug",
    "TargetSpecies",
    "DistributionCategory",
    "PharmaceuticalForm",
    "TherapeuticGroup",
    "SPC_Link",
)
ROWS = [
    (
        "A2",
        "Zeta Tabs 10 mg",
        "Holder B",
        None,
        "Meloxicam",
        "N",
        "Dogs, Cats",
        "POM-V",
        "Tablet",
        "NSAID",
        None,
    ),
    (
        "A1",
        "<b>Alpha</b> Drops",
        "Holder A",
        "<span>X</span>",
        "Clotrimazole; Marbofloxacin, Clotrimazole",
        "Y",
        "Dogs",
        "POM-V",
        "Ear drops, suspension",
        "Otic",
        "https://example/spc.pdf",
    ),
    ("A2", "Duplicate", "Holder", None, None, "N", None, None, None, None, None),
    ("A0", "Zeta tabs 10 mg", "Holder B", None, "Meloxicam", "N", "Dogs", "POM-V", "Tablet", "NSAID", None),
    (None, "No id", "Holder", None, None, None, None, None, None, None, None),
]


def workbook(path: Path, sheet: str = SHEET, header: tuple[str, ...] = HEADER) -> Path:
    book = Workbook()
    active = book.active
    assert active is not None
    active.title = sheet
    active.append(header)
    for row in ROWS:
        active.append(row)
    book.save(path)
    return path


def test_cleans_text_and_splits_lists() -> None:
    assert text("  <span>Eco  Animal</span> ") == "Eco Animal"
    assert text(None) is None
    assert text("<br>") is None
    assert items("Dogs, Cats;Dogs") == ["Dogs", "Cats"]
    assert items(None) == []


def test_reads_current_products_sorted_without_duplicates(tmp_path: Path) -> None:
    products = read_workbook(workbook(tmp_path / "vmd.xlsx"))
    assert [product.id for product in products] == ["A1", "A0"]
    alpha = products[0].to_json()
    assert alpha == {
        "id": "A1",
        "name": "Alpha Drops",
        "holder": "Holder A",
        "activeSubstances": ["Clotrimazole", "Marbofloxacin"],
        "targetSpecies": ["Dogs"],
        "category": "POM-V",
        "form": "Ear drops, suspension",
        "therapeuticGroup": "Otic",
        "controlled": True,
        "spcUrl": "https://example/spc.pdf",
    }
    assert products[1].name == "Zeta tabs 10 mg"


def test_rejects_a_workbook_with_the_wrong_shape(tmp_path: Path) -> None:
    with pytest.raises(ValueError, match="no CurrentAuthorisedProducts sheet"):
        read_workbook(workbook(tmp_path / "other.xlsx", sheet="Other"))
    with pytest.raises(ValueError, match="missing columns: TargetSpecies"):
        medications([("VMDProductNo", "Name", "MAHolder", "ActiveSubstances")])


def test_cli_downloads_the_workbook_when_no_source_is_given(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    fetched: list[str] = []

    def fake_download(url: str, target: Path) -> None:
        fetched.append(url)
        workbook(target)

    monkeypatch.setattr("meddata.cli.urllib.request.urlretrieve", fake_download)
    out = tmp_path / "vmd.json"
    main(["--out", str(out)])
    payload = json.loads(out.read_text(encoding="utf-8"))
    assert fetched == [SOURCE_URL]
    assert payload["source"] == SOURCE_URL
    assert json.loads(capsys.readouterr().out) == {"products": 2}


def test_cli_writes_the_index_with_its_licence(tmp_path: Path, capsys: pytest.CaptureFixture[str]) -> None:
    out = tmp_path / "out" / "vmd.json"
    main(["--source", str(workbook(tmp_path / "vmd.xlsx")), "--out", str(out)])
    payload = json.loads(out.read_text(encoding="utf-8"))
    assert "Open Government Licence" in payload["licence"]
    assert [product["id"] for product in payload["products"]] == ["A1", "A0"]
    assert json.loads(capsys.readouterr().out) == {"products": 2}
