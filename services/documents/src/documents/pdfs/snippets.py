import asyncio
import contextlib
import json
import sys
from collections.abc import Sequence
from typing import Any, Final

from jinja2 import TemplateSyntaxError, meta
from jinja2.sandbox import SandboxedEnvironment
from markupsafe import Markup, escape

ALLOWED_VARIABLES: Final = frozenset({"pet", "owner", "vet", "clinic", "date"})


MAX_SNIPPET_CHARS: Final = 2000


MAX_RENDERED_CHARS: Final = 20_000


RENDER_TIMEOUT_SECONDS: Final = 3.0


MAX_CONCURRENT_RENDERS: Final = 2


TEMPLATE_MARKERS: Final = ("{{", "{%", "{#")


WORKER_MODULE: Final = "documents.pdfs.snippet_worker"


TOO_LONG_MESSAGE: Final = f"The intro or closing renders to more than {MAX_RENDERED_CHARS} characters"


TOO_SLOW_MESSAGE: Final = "The intro or closing takes too long to render"


BROKEN_MESSAGE: Final = "The intro or closing could not be rendered"


sandbox = SandboxedEnvironment(autoescape=False, keep_trailing_newline=False)


render_slots = asyncio.Semaphore(MAX_CONCURRENT_RENDERS)


class SnippetError(ValueError):
    pass


class SnippetRenderError(Exception):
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


def snippet_variables(context: dict[str, Any]) -> dict[str, Any]:
    return {key: context.get(key) for key in ALLOWED_VARIABLES}


def render_text(source: str, context: dict[str, Any], max_chars: int = MAX_RENDERED_CHARS) -> str:
    rendered: list[str] = []
    size = 0
    for chunk in sandbox.from_string(source).generate(snippet_variables(context)):
        size += len(chunk)
        if size > max_chars:
            raise SnippetRenderError(TOO_LONG_MESSAGE)
        rendered.append(chunk)
    return "".join(rendered)


def as_markup(text: str) -> Markup:
    stripped = text.strip()
    if not stripped:
        return Markup("")
    return Markup("<br>").join(escape(line) for line in stripped.splitlines())


def is_plain(source: str) -> bool:
    return not any(marker in source for marker in TEMPLATE_MARKERS)


def parse_worker_output(output: bytes, count: int) -> list[str]:
    try:
        result = json.loads(output)
    except ValueError as error:
        raise SnippetRenderError(BROKEN_MESSAGE) from error
    if not isinstance(result, dict):
        raise SnippetRenderError(BROKEN_MESSAGE)
    reported = result.get("error")
    if isinstance(reported, str):
        raise SnippetRenderError(reported)
    texts = result.get("texts")
    if not isinstance(texts, list) or len(texts) != count or not all(isinstance(t, str) for t in texts):
        raise SnippetRenderError(BROKEN_MESSAGE)
    return texts


async def render_isolated(
    sources: Sequence[str], context: dict[str, Any], timeout_seconds: float = RENDER_TIMEOUT_SECONDS
) -> list[str]:
    request = json.dumps({"sources": list(sources), "context": snippet_variables(context)}).encode()
    async with render_slots:
        process = await asyncio.create_subprocess_exec(
            sys.executable,
            "-m",
            WORKER_MODULE,
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
        try:
            output, _ = await asyncio.wait_for(process.communicate(request), timeout=timeout_seconds)
        except TimeoutError as error:
            raise SnippetRenderError(TOO_SLOW_MESSAGE) from error
        finally:
            if process.returncode is None:
                with contextlib.suppress(ProcessLookupError):
                    process.kill()
                await process.wait()
    return parse_worker_output(output, len(sources))


async def render_snippets(sources: Sequence[str], context: dict[str, Any]) -> list[Markup]:
    if all(is_plain(source) for source in sources):
        return [as_markup(source) for source in sources]
    return [as_markup(text) for text in await render_isolated(sources, context)]
