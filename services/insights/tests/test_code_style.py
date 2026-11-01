import ast
import io
import tokenize
from pathlib import Path

import pytest

SERVICE_ROOT = Path(__file__).resolve().parents[1]
PYTHON_FILES = sorted(
    path
    for folder in ("src", "tests")
    for path in (SERVICE_ROOT / folder).rglob("*.py")
    if "__pycache__" not in path.parts
)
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
    source = path.read_text(encoding="utf-8")
    comments = [
        f"{token.start[0]}: {token.string}"
        for token in tokenize.generate_tokens(io.StringIO(source).readline)
        if token.type == tokenize.COMMENT
    ]
    assert comments == []


@pytest.mark.parametrize("path", PYTHON_FILES, ids=lambda path: str(path.relative_to(SERVICE_ROOT)))
def test_python_file_has_no_docstrings(path: Path) -> None:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    owners = [
        tree,
        *(
            node
            for node in ast.walk(tree)
            if isinstance(node, ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef)
        ),
    ]
    documented = [
        getattr(owner, "name", "<module>") for owner in owners if ast.get_docstring(owner) is not None
    ]
    assert documented == []


@pytest.mark.parametrize("path", HASH_COMMENT_FILES, ids=lambda path: path.name)
def test_config_file_has_no_comments(path: Path) -> None:
    assert path.exists()
    lines = [
        f"{number}: {line}"
        for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1)
        if line.lstrip().startswith("#")
    ]
    assert lines == []
