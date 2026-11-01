import json
from pathlib import Path
from typing import Any

import pytest

from seedgen.build import DEFAULT_SEED
from seedgen.cli import main
from tests.conftest import MANIFEST_PATH


def test_cli_writes_compact_json_and_prints_counts(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    out = tmp_path / "generated.json"
    main(["--manifest", str(MANIFEST_PATH), "--out", str(out)])
    written = json.loads(out.read_text())
    counts = json.loads(capsys.readouterr().out)
    assert counts["appointments"] == len(written["appointments"])
    assert written["anchor"] == "2026-11-02"


def test_cli_passes_the_seed_through(tmp_path: Path, data: dict[str, Any]) -> None:
    same = tmp_path / "same.json"
    other = tmp_path / "other.json"
    main(["--manifest", str(MANIFEST_PATH), "--out", str(same), "--seed", str(DEFAULT_SEED)])
    main(["--manifest", str(MANIFEST_PATH), "--out", str(other), "--seed", str(DEFAULT_SEED + 1)])
    assert json.loads(same.read_text()) == json.loads(json.dumps(data))
    assert json.loads(other.read_text()) != json.loads(same.read_text())


def test_committed_generated_file_is_current(tmp_path: Path) -> None:
    out = tmp_path / "generated.json"
    main(["--manifest", str(MANIFEST_PATH), "--out", str(out)])
    committed = MANIFEST_PATH.parent / "generated.json"
    assert json.loads(out.read_text()) == json.loads(committed.read_text())
