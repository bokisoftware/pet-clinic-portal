from typing import Any, Final

from jinja2 import TemplateSyntaxError, meta
from jinja2.sandbox import SandboxedEnvironment
from markupsafe import Markup, escape

ALLOWED_VARIABLES: Final = frozenset({"pet", "owner", "vet", "clinic", "date"})
MAX_SNIPPET_CHARS: Final = 2000

sandbox = SandboxedEnvironment(autoescape=False, keep_trailing_newline=False)


class SnippetError(ValueError):
    pass


def validate_snippet(source: str) -> None:
    if len(source) > MAX_SNIPPET_CHARS:
        raise SnippetError(f"Keep it under {MAX_SNIPPET_CHARS} characters")
    try:
        parsed = sandbox.parse(source)
    except TemplateSyntaxError as error:
        raise SnippetError(f"Line {error.lineno}: {error.message}") from error
    unknown = sorted(meta.find_undeclared_variables(parsed) - ALLOWED_VARIABLES)
    if unknown:
        allowed = ", ".join(sorted(ALLOWED_VARIABLES))
        raise SnippetError(f"Unknown placeholder {unknown[0]}; use {allowed}")


def render_snippet(source: str, context: dict[str, Any]) -> Markup:
    if not source.strip():
        return Markup("")
    text = sandbox.from_string(source).render({key: context.get(key) for key in ALLOWED_VARIABLES})
    return Markup("<br>").join(escape(line) for line in text.strip().splitlines())
