import json
import logging
from dataclasses import dataclass
from typing import Any, Final, Protocol

import httpx

logger = logging.getLogger(__name__)

DEFAULT_MAX_TOKENS: Final = 2000
TRUNCATION_RETRY_FACTOR: Final = 2
TEMPERATURE: Final = 0.1
REASONING_OFF: Final = "none"
OPENROUTER_ROUTING: Final[dict[str, Any]] = {"data_collection": "deny", "zdr": True, "sort": "throughput"}


class LlmError(Exception):
    pass


@dataclass(frozen=True, slots=True)
class JsonCompletionRequest:
    system: str
    user: str
    schema_name: str
    schema: dict[str, Any]
    max_tokens: int = DEFAULT_MAX_TOKENS


class JsonChatClient(Protocol):
    async def complete_json(self, request: JsonCompletionRequest) -> Any: ...


@dataclass(frozen=True, slots=True)
class LlmSettings:
    base_url: str
    model: str
    reasoning_effort: str
    timeout_seconds: float
    api_key: str
    openrouter: bool = False


class TruncatedAnswerError(Exception):
    pass


def parse_json_text(text: str) -> Any:
    stripped = text.strip()
    if stripped.startswith("```"):
        stripped = stripped.strip("`").removeprefix("json").strip()
    try:
        return json.loads(stripped)
    except json.JSONDecodeError as error:
        raise LlmError("The model answered with invalid JSON") from error


class OpenAiCompatibleClient:
    def __init__(self, settings: LlmSettings, transport: httpx.AsyncBaseTransport | None = None) -> None:
        self.settings = settings
        self.transport = transport

    def request_body(self, request: JsonCompletionRequest, max_tokens: int) -> dict[str, Any]:
        body: dict[str, Any] = {
            "model": self.settings.model,
            "messages": [
                {"role": "system", "content": request.system},
                {"role": "user", "content": request.user},
            ],
            "max_tokens": max_tokens,
            "temperature": TEMPERATURE,
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": request.schema_name, "schema": request.schema, "strict": False},
            },
        }
        if self.settings.openrouter:
            body["provider"] = OPENROUTER_ROUTING
            body["usage"] = {"include": True}
            if self.settings.reasoning_effort != REASONING_OFF:
                body["reasoning"] = {"effort": self.settings.reasoning_effort}
        elif self.settings.reasoning_effort != REASONING_OFF:
            body["reasoning_effort"] = self.settings.reasoning_effort
            body["chat_template_kwargs"] = {"reasoning_effort": self.settings.reasoning_effort}
        return body

    async def complete_json(self, request: JsonCompletionRequest) -> Any:
        try:
            return await self.complete_once(request, request.max_tokens)
        except TruncatedAnswerError:
            retry_tokens = request.max_tokens * TRUNCATION_RETRY_FACTOR
            logger.info("model answer truncated, retrying", extra={"maxTokens": retry_tokens})
        try:
            return await self.complete_once(request, retry_tokens)
        except TruncatedAnswerError as error:
            raise LlmError("The model ran out of room before it finished answering") from error

    async def complete_once(self, request: JsonCompletionRequest, max_tokens: int) -> Any:
        url = f"{self.settings.base_url.rstrip('/')}/chat/completions"
        headers = {"authorization": f"Bearer {self.settings.api_key}"} if self.settings.api_key else {}
        try:
            async with httpx.AsyncClient(
                timeout=self.settings.timeout_seconds, transport=self.transport
            ) as http:
                response = await http.post(url, json=self.request_body(request, max_tokens), headers=headers)
        except httpx.TimeoutException as error:
            raise LlmError("The model took too long to answer") from error
        except httpx.HTTPError as error:
            raise LlmError("The model server is unreachable") from error
        if response.status_code >= 400:
            raise LlmError(f"The model server returned {response.status_code}")
        try:
            data = response.json()
            choice = data["choices"][0]
            text = (choice.get("message") or {}).get("content") or ""
            finish_reason = choice.get("finish_reason")
        except (ValueError, KeyError, IndexError, TypeError, AttributeError) as error:
            raise LlmError("The model server returned an unexpected response shape") from error
        if finish_reason == "length" or not str(text).strip():
            raise TruncatedAnswerError()
        return parse_json_text(str(text))
