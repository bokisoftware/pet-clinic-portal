import json
from pathlib import Path

import pytest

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


def test_committed_generated_file_is_current(tmp_path: Path) -> None:
    out = tmp_path / "generated.json"
    main(["--manifest", str(MANIFEST_PATH), "--out", str(out)])
    committed = MANIFEST_PATH.parent / "generated.json"
    assert json.loads(out.read_text()) == json.loads(committed.read_text())
