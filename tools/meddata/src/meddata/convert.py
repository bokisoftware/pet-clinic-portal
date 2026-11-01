import re
from collections.abc import Iterable, Iterator
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Final

from openpyxl import load_workbook

SHEET: Final = "CurrentAuthorisedProducts"
SOURCE_URL: Final = (
    "https://www.vmd.defra.gov.uk/ProductInformationDatabase/downloads/VMD_ProductInformationDatabase.xlsx"
)
REQUIRED: Final = ("VMDProductNo", "Name", "MAHolder", "ActiveSubstances", "TargetSpecies")
TAG: Final = re.compile(r"<[^>]+>")
SPLIT: Final = re.compile(r"\s*[,;]\s*")


@dataclass(frozen=True, slots=True)
class Medication:
    id: str
    name: str
    holder: str
    active_substances: list[str]
    target_species: list[str]
    category: str | None
    form: str | None
    therapeutic_group: str | None
    controlled: bool
    spc_url: str | None

    def to_json(self) -> dict[str, Any]:
        raw = asdict(self)
        return {
            "id": raw["id"],
            "name": raw["name"],
            "holder": raw["holder"],
            "activeSubstances": raw["active_substances"],
            "targetSpecies": raw["target_species"],
            "category": raw["category"],
            "form": raw["form"],
            "therapeuticGroup": raw["therapeutic_group"],
            "controlled": raw["controlled"],
            "spcUrl": raw["spc_url"],
        }


def text(value: object) -> str | None:
    if value is None:
        return None
    cleaned = " ".join(TAG.sub(" ", str(value)).split())
    return cleaned or None


def items(value: object) -> list[str]:
    cleaned = text(value)
    if cleaned is None:
        return []
    seen: dict[str, None] = {}
    for part in SPLIT.split(cleaned):
        if part:
            seen.setdefault(part, None)
    return list(seen)


def medication(row: dict[str, object]) -> Medication | None:
    product_id = text(row.get("VMDProductNo"))
    name = text(row.get("Name"))
    holder = text(row.get("MAHolder"))
    if not product_id or not name or not holder:
        return None
    return Medication(
        id=product_id,
        name=name,
        holder=holder,
        active_substances=items(row.get("ActiveSubstances")),
        target_species=items(row.get("TargetSpecies")),
        category=text(row.get("DistributionCategory")),
        form=text(row.get("PharmaceuticalForm")),
        therapeutic_group=text(row.get("TherapeuticGroup")),
        controlled=text(row.get("ControlledDrug")) == "Y",
        spc_url=text(row.get("SPC_Link")),
    )


def records(rows: Iterable[tuple[object, ...]]) -> Iterator[dict[str, object]]:
    iterator = iter(rows)
    header = [str(cell) if cell is not None else "" for cell in next(iterator, ())]
    missing = [name for name in REQUIRED if name not in header]
    if missing:
        raise ValueError(f"the workbook is missing columns: {', '.join(missing)}")
    for row in iterator:
        yield dict(zip(header, row, strict=False))


def medications(rows: Iterable[tuple[object, ...]]) -> list[Medication]:
    unique: dict[tuple[str, str, str], Medication] = {}
    ids: set[str] = set()
    for row in records(rows):
        item = medication(row)
        if item is None or item.id in ids:
            continue
        ids.add(item.id)
        key = (item.name.lower(), (item.form or "").lower(), item.holder.lower())
        known = unique.get(key)
        if known is None or item.id < known.id:
            unique[key] = item
    return sorted(unique.values(), key=lambda item: (item.name.lower(), item.id))


def read_workbook(path: Path) -> list[Medication]:
    workbook = load_workbook(path, read_only=True)
    try:
        if SHEET not in workbook.sheetnames:
            raise ValueError(f"the workbook has no {SHEET} sheet")
        return medications(workbook[SHEET].iter_rows(values_only=True))
    finally:
        workbook.close()
