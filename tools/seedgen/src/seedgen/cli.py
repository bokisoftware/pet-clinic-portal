import argparse
import json
from pathlib import Path

from seedgen.build import DEFAULT_SEED, generate


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="seedgen")
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--campaigns-out", type=Path)
    parser.add_argument("--billing-out", type=Path)
    parser.add_argument("--documents-out", type=Path)
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    args = parser.parse_args(argv)
    manifest = json.loads(args.manifest.read_text())
    data = generate(manifest, args.seed)
    campaigns = data.pop("campaignPlan")
    billing = data.pop("billingPlan")
    documents = data.pop("documentsPlan")
    args.out.write_text(json.dumps(data, separators=(",", ":"), sort_keys=True) + "\n")
    plans = ((args.campaigns_out, campaigns), (args.billing_out, billing), (args.documents_out, documents))
    for path, plan in plans:
        if path is not None:
            path.write_text(json.dumps(plan, indent=2, ensure_ascii=False) + "\n")
    counts = {key: len(value) for key, value in data.items() if isinstance(value, list)}
    counts["campaignClinics"] = len(campaigns["clinics"])
    counts["unpaidInvoices"] = len(billing["unpaidAppointmentIds"])
    counts["demoFiles"] = len(documents["files"])
    print(json.dumps(counts, sort_keys=True))
