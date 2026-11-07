from pathlib import Path

import pytest

from petportal_service.code_style_testing import comments_in, docstrings_in, hash_comment_lines, python_files

SERVICE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_FILES = python_files(SERVICE_ROOT)
HASH_COMMENT_FILES = sorted(
    [
        *(
            SERVICE_ROOT / name
            for name in ("Dockerfile", "Makefile", "pyproject.toml", ".gitignore", "../.dockerignore")
        ),
        *(SERVICE_ROOT / "evals").glob("*.yaml"),
    ]
)


def test_python_files_were_found() -> None:
    assert len(PYTHON_FILES) > 40


@pytest.mark.parametrize("path", PYTHON_FILES, ids=lambda path: str(path.relative_to(SERVICE_ROOT)))
def test_python_file_has_no_comments(path: Path) -> None:
    assert comments_in(path) == []


@pytest.mark.parametrize("path", PYTHON_FILES, ids=lambda path: str(path.relative_to(SERVICE_ROOT)))
def test_python_file_has_no_docstrings(path: Path) -> None:
    assert docstrings_in(path) == []


@pytest.mark.parametrize("path", HASH_COMMENT_FILES, ids=lambda path: path.name)
def test_config_file_has_no_comments(path: Path) -> None:
    assert path.exists()
    assert hash_comment_lines(path) == []
