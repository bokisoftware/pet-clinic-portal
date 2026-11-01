import argparse
import json
from pathlib import Path

from seedgen.build import DEFAULT_SEED, generate


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(prog="seedgen")
    parser.add_argument("--manifest", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--seed", type=int, default=DEFAULT_SEED)
    args = parser.parse_args(argv)
    manifest = json.loads(args.manifest.read_text())
    data = generate(manifest, args.seed)
    args.out.write_text(json.dumps(data, separators=(",", ":"), sort_keys=True) + "\n")
    counts = {key: len(value) for key, value in data.items() if isinstance(value, list)}
    print(json.dumps(counts, sort_keys=True))
