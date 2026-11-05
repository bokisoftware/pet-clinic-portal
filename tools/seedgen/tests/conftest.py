import json
from pathlib import Path
from typing import Any

import pytest

from seedgen.build import generate

REPO = Path(__file__).resolve().parents[3]
MANIFEST_PATH = REPO / "services" / "portal" / "src" / "domain" / "seed" / "manifest.json"
CAMPAIGNS_PATH = REPO / "services" / "campaigns" / "demo-campaigns.json"
BILLING_PATH = REPO / "services" / "billing" / "demo-billing.json"
DOCUMENTS_PATH = REPO / "services" / "documents" / "demo-files.json"


@pytest.fixture(scope="session")
def manifest() -> dict[str, Any]:
    loaded: dict[str, Any] = json.loads(MANIFEST_PATH.read_text())
    return loaded


@pytest.fixture(scope="session")
def data(manifest: dict[str, Any]) -> dict[str, Any]:
    return generate(manifest)
