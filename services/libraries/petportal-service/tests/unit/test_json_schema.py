from pydantic import BaseModel, ConfigDict

from petportal_service.json_schema import optional_fields_not_null


class Lab(BaseModel):
    model_config = ConfigDict(
        json_schema_extra=optional_fields_not_null, json_schema_serialization_defaults_required=True
    )

    test: str
    unit: str | None = None
    flag: str | int | None = None
    result: str | None
    severity: str = "moderate"


def test_a_field_that_defaults_to_none_is_left_out_instead_of_null() -> None:
    schema = Lab.model_json_schema(mode="serialization")

    assert schema["properties"]["unit"] == {"type": "string", "title": "Unit"}
    assert "unit" not in schema["required"]


def test_required_defaulted_and_multi_type_fields_keep_their_shape() -> None:
    schema = Lab.model_json_schema(mode="serialization")

    assert {"type": "null"} in schema["properties"]["result"]["anyOf"]
    assert {"type": "null"} in schema["properties"]["flag"]["anyOf"]
    assert schema["required"] == ["test", "flag", "result", "severity"]
