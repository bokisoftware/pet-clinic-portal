import json
from pathlib import Path
from typing import Any

import pytest

from seedgen.generate import generate

REPO = Path(__file__).resolve().parents[3]
MANIFEST_PATH = REPO / "backend" / "src" / "domain" / "seed" / "manifest.json"


@pytest.fixture(scope="session")
def manifest() -> dict[str, Any]:
    loaded: dict[str, Any] = json.loads(MANIFEST_PATH.read_text())
    return loaded


@pytest.fixture(scope="session")
def data(manifest: dict[str, Any]) -> dict[str, Any]:
    return generate(manifest)
