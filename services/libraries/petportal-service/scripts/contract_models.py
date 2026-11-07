import argparse
import json
import re
import subprocess
import tempfile
from pathlib import Path
from typing import Any, Final

REF: Final = re.compile(r"#/components/schemas/(\w+)")
CODEGEN_OPTIONS: Final = (
    "--input-file-type",
    "jsonschema",
    "--output-model-type",
    "pydantic_v2.BaseModel",
    "--target-python-version",
    "3.12",
    "--snake-case-field",
    "--use-annotated",
    "--field-constraints",
    "--use-standard-collections",
    "--use-union-operator",
    "--use-double-quotes",
    "--enum-field-as-literal",
    "all",
    "--disable-timestamp",
    "--collapse-root-models",
    "--formatters",
    "ruff-format",
    "--custom-file-header",
    "",
)


def referenced(schema: Any) -> set[str]:
    return set(REF.findall(json.dumps(schema)))


def closure(schemas: dict[str, Any], roots: list[str]) -> dict[str, Any]:
    wanted: dict[str, Any] = {}
    pending = list(roots)
    while pending:
        name = pending.pop()
        if name in wanted:
            continue
        wanted[name] = schemas[name]
        pending.extend(referenced(schemas[name]) - wanted.keys())
    return dict(sorted(wanted.items()))


def literal_alias(name: str, schema: dict[str, Any]) -> str:
    values = ", ".join(f'"{value}"' for value in schema["enum"])
    return f"type {name} = Literal[{values}]"


def generate(openapi: Path, output: Path, roots: list[str], aliases: list[str]) -> None:
    schemas = json.loads(openapi.read_text(encoding="utf-8"))["components"]["schemas"]
    document = REF.sub(r"#/$defs/\1", json.dumps({"$defs": closure(schemas, roots)}, indent=2))
    with tempfile.TemporaryDirectory() as folder:
        source = Path(folder) / "contract.schema.json"
        source.write_text(document, encoding="utf-8")
        subprocess.run(
            ["datamodel-codegen", "--input", str(source), "--output", str(output), *CODEGEN_OPTIONS],
            check=True,
        )
    text = output.read_text(encoding="utf-8").replace("class Model(RootModel[Any]):\n    root: Any\n", "")
    lines = [line for line in text.splitlines() if not line.lstrip().startswith("#")]
    lines += ["", *(literal_alias(name, schemas[name]) for name in aliases), ""]
    output.write_text("\n".join(lines).strip() + "\n", encoding="utf-8")
    subprocess.run(["ruff", "format", "--quiet", str(output)], check=True)
    subprocess.run(["ruff", "check", "--fix", "--quiet", str(output)], check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Pydantic models for a part of an OpenAPI document")
    parser.add_argument("openapi", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--roots", required=True, help="comma-separated schema names")
    parser.add_argument("--aliases", default="", help="enum schemas to emit as Literal type aliases")
    arguments = parser.parse_args()
    generate(
        arguments.openapi,
        arguments.output,
        arguments.roots.split(","),
        [name for name in arguments.aliases.split(",") if name],
    )


if __name__ == "__main__":
    main()
