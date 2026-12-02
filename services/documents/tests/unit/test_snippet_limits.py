import io
import json
import time

import pytest

from documents.pdfs import snippets
from documents.pdfs.snippet_worker import render_request, run
from documents.pdfs.snippets import (
    BROKEN_MESSAGE,
    MAX_RENDERED_CHARS,
    TOO_LONG_MESSAGE,
    TOO_SLOW_MESSAGE,
    SnippetRenderError,
    parse_worker_output,
    render_isolated,
    render_snippets,
    render_text,
)

NESTED_LOOPS = (
    "{% for a in range(100000) %}{% for b in range(100000) %}{% for c in range(100000) %}"
    "{% endfor %}{% endfor %}{% endfor %}"
)
DOUBLING = "{% set a = 'xxxxxxxx' %}" + "{% set a = a ~ a %}" * 40 + "{{ a|length }}"


def test_output_is_capped_while_rendering() -> None:
    assert render_text("{{ pet.name }}", {"pet": {"name": "Max"}}) == "Max"
    with pytest.raises(SnippetRenderError, match="more than"):
        render_text("{% for i in range(100000) %}x{% endfor %}", {})
    with pytest.raises(SnippetRenderError):
        render_text("{{ 'ab' }}", {}, max_chars=1)


def test_worker_reports_texts_or_errors_as_json() -> None:
    assert render_request(
        json.dumps({"sources": ["Hi {{ pet.name }}"], "context": {"pet": {"name": "Max"}}})
    ) == {"texts": ["Hi Max"]}
    assert render_request(json.dumps({"sources": ["{{ 'x' * 100000 }}"], "context": {}})) == {
        "error": TOO_LONG_MESSAGE
    }
    assert render_request("not json") == {"error": BROKEN_MESSAGE}
    unsafe = {"sources": ["{{ pet.__class__.__mro__ }}"], "context": {"pet": {}}}
    assert render_request(json.dumps(unsafe)) == {"error": BROKEN_MESSAGE}
    sink = io.StringIO()
    assert run(io.StringIO(json.dumps({"sources": [], "context": {}})), sink) == 0
    assert json.loads(sink.getvalue()) == {"texts": []}


def test_worker_output_is_checked() -> None:
    assert parse_worker_output(b'{"texts": ["a"]}', 1) == ["a"]
    for broken in (b"garbage", b"[]", b'{"texts": ["a", "b"]}', b'{"texts": [1]}', b"{}"):
        with pytest.raises(SnippetRenderError, match="could not be rendered"):
            parse_worker_output(broken, 1)
    with pytest.raises(SnippetRenderError, match="too long"):
        parse_worker_output(b'{"error": "too long"}', 1)


async def test_nested_loops_hit_the_total_time_limit() -> None:
    started = time.monotonic()
    with pytest.raises(SnippetRenderError) as caught:
        await render_isolated([NESTED_LOOPS], {}, timeout_seconds=1.0)
    assert str(caught.value) == TOO_SLOW_MESSAGE
    assert time.monotonic() - started < 5


async def test_doubling_strings_hit_the_memory_or_output_limit() -> None:
    with pytest.raises(SnippetRenderError):
        await render_snippets([DOUBLING, "plain"], {})


async def test_snippets_within_limits_render_in_the_worker() -> None:
    rendered = await render_snippets(["{% for i in range(3) %}{{ i }}{% endfor %}", "x" * 10], {})
    assert [str(text) for text in rendered] == ["012", "x" * 10]
    long_output = "{% for i in range(" + str(MAX_RENDERED_CHARS) + ") %}x{% endfor %}"
    assert len(str((await render_snippets([long_output], {}))[0])) == MAX_RENDERED_CHARS


def test_the_worker_module_name_points_at_the_worker() -> None:
    assert snippets.WORKER_MODULE == "documents.pdfs.snippet_worker"
