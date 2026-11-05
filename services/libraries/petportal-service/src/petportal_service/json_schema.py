from typing import Any


def optional_fields_not_null(schema: dict[str, Any]) -> None:
    required: list[str] = schema.get("required", [])
    for name, field in schema.get("properties", {}).items():
        if "default" not in field or field["default"] is not None or "anyOf" not in field:
            continue
        variants = [variant for variant in field["anyOf"] if variant != {"type": "null"}]
        if len(variants) != 1:
            continue
        del field["anyOf"]
        del field["default"]
        field.update(variants[0])
        if name in required:
            required.remove(name)
