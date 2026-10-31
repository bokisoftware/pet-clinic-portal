from pathlib import Path

import yaml
from pydantic import BaseModel, ConfigDict, Field
from pydantic.alias_generators import to_camel


class RetrievalCase(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")

    id: str = Field(min_length=1)
    clinic_slug: str = Field(min_length=1)
    email: str = Field(min_length=3)
    pet: str = Field(min_length=1)
    question: str = Field(min_length=1, max_length=1000)
    expected_title: str = Field(min_length=1)


class RetrievalSuite(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")

    cases: list[RetrievalCase] = Field(min_length=1)


def load_suite(path: Path) -> RetrievalSuite:
    return RetrievalSuite.model_validate(yaml.safe_load(path.read_text(encoding="utf-8")))
