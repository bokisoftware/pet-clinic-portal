import ast
import io
import tokenize
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def python_files() -> list[Path]:
    return sorted([*ROOT.joinpath("src").rglob("*.py"), *ROOT.joinpath("tests").rglob("*.py")])


def test_no_comment_tokens() -> None:
    offenders = []
    for path in python_files():
        tokens = tokenize.generate_tokens(io.StringIO(path.read_text()).readline)
        offenders += [
            f"{path}:{token.start[0]}"
            for token in tokens
            if token.type == tokenize.COMMENT and not token.string.startswith("# type: ignore")
        ]
    assert offenders == []


def test_no_docstrings() -> None:
    offenders = []
    for path in python_files():
        tree = ast.parse(path.read_text())
        nodes = [
            tree,
            *(
                node
                for node in ast.walk(tree)
                if isinstance(node, ast.FunctionDef | ast.AsyncFunctionDef | ast.ClassDef)
            ),
        ]
        offenders += [
            f"{path}:{getattr(node, 'lineno', 1)}" for node in nodes if ast.get_docstring(node) is not None
        ]
    assert offenders == []
