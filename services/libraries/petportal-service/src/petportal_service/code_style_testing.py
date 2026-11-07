import ast
import io
import tokenize
from pathlib import Path


def python_files(service_root: Path) -> list[Path]:
    return sorted(
        path
        for folder in ("src", "tests")
        for path in (service_root / folder).rglob("*.py")
        if "__pycache__" not in path.parts
    )


def comments_in(path: Path) -> list[str]:
    source = path.read_text(encoding="utf-8")
    return [
        f"{token.start[0]}: {token.string}"
        for token in tokenize.generate_tokens(io.StringIO(source).readline)
        if token.type == tokenize.COMMENT
    ]


def docstrings_in(path: Path) -> list[str]:
    tree = ast.parse(path.read_text(encoding="utf-8"))
    owners = [
        tree,
        *(
            node
            for node in ast.walk(tree)
            if isinstance(node, ast.ClassDef | ast.FunctionDef | ast.AsyncFunctionDef)
        ),
    ]
    return [getattr(owner, "name", "<module>") for owner in owners if ast.get_docstring(owner) is not None]


def hash_comment_lines(path: Path) -> list[str]:
    return [
        f"{number}: {line}"
        for number, line in enumerate(path.read_text(encoding="utf-8").splitlines(), start=1)
        if line.lstrip().startswith("#")
    ]
