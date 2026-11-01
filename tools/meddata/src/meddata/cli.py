import argparse
import json
import urllib.request
from pathlib import Path
from tempfile import TemporaryDirectory

from meddata.convert import SOURCE_URL, read_workbook

LICENCE = (
    "Contains public sector information licensed under the Open Government Licence v3.0 "
    "(Veterinary Medicines Directorate, Product Information Database)"
)


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="meddata")
    parser.add_argument("--source", help="a local copy of the VMD workbook; downloaded when left out")
    parser.add_argument("--out", type=Path, required=True)
    args = parser.parse_args(argv)
    with TemporaryDirectory() as folder:
        source = Path(args.source) if args.source else Path(folder) / "vmd.xlsx"
        if not args.source:
            urllib.request.urlretrieve(SOURCE_URL, source)
        products = read_workbook(source)
    payload = {"licence": LICENCE, "source": SOURCE_URL, "products": [item.to_json() for item in products]}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(
        json.dumps(payload, separators=(",", ":"), ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(json.dumps({"products": len(products)}))
