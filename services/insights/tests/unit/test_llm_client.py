import json
from dataclasses import replace
from typing import Any

import httpx
import pytest

from insights.llm.client import (
    JsonCompletionRequest,
    LlmError,
    LlmSettings,
    OpenAiCompatibleClient,
    parse_json_text,
)

SETTINGS = LlmSettings(
    base_url="http://llm.test/v1/", model="chat", reasoning_effort="low", timeout_seconds=5, api_key="k"
)
REQUEST = JsonCompletionRequest(
    system="sys", user="usr", schema_name="answer", schema={"type": "object"}, max_tokens=100
)


def completion(content: str | None, finish_reason: str = "stop") -> dict[str, Any]:
    return {"choices": [{"finish_reason": finish_reason, "message": {"content": content}}]}


class ScriptedServer:
    def __init__(self, *responses: httpx.Response | Exception) -> None:
        self.responses = list(responses)
        self.bodies: list[dict[str, Any]] = []
        self.urls: list[str] = []
        self.authorizations: list[str | None] = []

    def __call__(self, request: httpx.Request) -> httpx.Response:
        self.bodies.append(json.loads(request.content))
        self.urls.append(str(request.url))
        self.authorizations.append(request.headers.get("authorization"))
        response = self.responses.pop(0)
        if isinstance(response, Exception):
            raise response
        return response


def client_for(server: ScriptedServer, settings: LlmSettings = SETTINGS) -> OpenAiCompatibleClient:
    return OpenAiCompatibleClient(settings, transport=httpx.MockTransport(server))


async def test_sends_reasoning_effort_and_json_schema() -> None:
    server = ScriptedServer(httpx.Response(200, json=completion('{"ok": true}')))
    assert await client_for(server).complete_json(REQUEST) == {"ok": True}
    [body] = server.bodies
    assert server.urls == ["http://llm.test/v1/chat/completions"]
    assert body["model"] == "chat"
    assert body["reasoning_effort"] == "low"
    assert body["chat_template_kwargs"] == {"reasoning_effort": "low"}
    assert body["response_format"]["json_schema"] == {
        "name": "answer",
        "schema": {"type": "object"},
        "strict": False,
    }
    assert body["messages"][0] == {"role": "system", "content": "sys"}
    assert body["max_tokens"] == 100


async def test_sends_a_bearer_token_only_when_a_key_is_set() -> None:
    keyed = ScriptedServer(httpx.Response(200, json=completion('{"ok": true}')))
    await client_for(keyed, replace(SETTINGS, api_key="secret")).complete_json(REQUEST)
    assert keyed.authorizations == ["Bearer secret"]
    keyless = ScriptedServer(httpx.Response(200, json=completion('{"ok": true}')))
    await client_for(keyless, replace(SETTINGS, api_key="")).complete_json(REQUEST)
    assert keyless.authorizations == [None]


async def test_reasoning_effort_none_is_not_sent() -> None:
    settings = LlmSettings(
        base_url="http://llm.test/v1", model="m", reasoning_effort="none", timeout_seconds=5, api_key="k"
    )
    server = ScriptedServer(httpx.Response(200, json=completion("{}")))
    await client_for(server, settings).complete_json(REQUEST)
    assert "reasoning_effort" not in server.bodies[0]


@pytest.mark.parametrize("first", [completion('{"a"', "length"), completion(""), completion(None)])
async def test_retries_once_with_double_budget(first: dict[str, Any]) -> None:
    server = ScriptedServer(httpx.Response(200, json=first), httpx.Response(200, json=completion('{"a": 1}')))
    assert await client_for(server).complete_json(REQUEST) == {"a": 1}
    assert [body["max_tokens"] for body in server.bodies] == [100, 200]


async def test_fails_after_second_truncation() -> None:
    server = ScriptedServer(
        httpx.Response(200, json=completion("", "length")), httpx.Response(200, json=completion("", "length"))
    )
    with pytest.raises(LlmError, match="ran out of room"):
        await client_for(server).complete_json(REQUEST)


@pytest.mark.parametrize(
    ("response", "message"),
    [
        (httpx.Response(500, text="boom"), "returned 500"),
        (httpx.Response(200, json={"nothing": []}), "unexpected response shape"),
        (httpx.Response(200, text="not json"), "unexpected response shape"),
        (httpx.Response(200, json=completion("not json")), "invalid JSON"),
        (httpx.ReadTimeout("slow"), "too long"),
        (httpx.ConnectError("refused"), "unreachable"),
    ],
)
async def test_errors_become_llm_errors(response: httpx.Response | Exception, message: str) -> None:
    with pytest.raises(LlmError, match=message):
        await client_for(ScriptedServer(response)).complete_json(REQUEST)


def test_parse_json_text_strips_code_fences() -> None:
    assert parse_json_text('```json\n{"a": 1}\n```') == {"a": 1}
    assert parse_json_text(' {"b": 2} ') == {"b": 2}


async def test_openrouter_gets_private_routing_and_its_reasoning_form() -> None:
    server = ScriptedServer(httpx.Response(200, json=completion('{"ok": true}')))
    settings = LlmSettings(
        base_url="https://openrouter.test/api/v1",
        model="openai/gpt-oss-120b",
        reasoning_effort="low",
        timeout_seconds=5,
        api_key="sk-or",
        openrouter=True,
    )
    assert await client_for(server, settings).complete_json(REQUEST) == {"ok": True}
    [body] = server.bodies
    assert body["provider"] == {"data_collection": "deny", "zdr": True, "sort": "throughput"}
    assert body["reasoning"] == {"effort": "low"}
    assert body["usage"] == {"include": True}
    assert "reasoning_effort" not in body
    assert "chat_template_kwargs" not in body
    quiet = ScriptedServer(httpx.Response(200, json=completion('{"ok": true}')))
    await client_for(quiet, replace(settings, reasoning_effort="none")).complete_json(REQUEST)
    assert "reasoning" not in quiet.bodies[0]
