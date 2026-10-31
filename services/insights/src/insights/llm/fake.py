from collections.abc import Sequence
from typing import Any

from insights.llm.client import JsonCompletionRequest, LlmError


class FakeJsonChatClient:
    def __init__(self, answers: Sequence[Any] = (), error: LlmError | None = None) -> None:
        self.answers = list(answers)
        self.error = error
        self.requests: list[JsonCompletionRequest] = []

    async def complete_json(self, request: JsonCompletionRequest) -> Any:
        self.requests.append(request)
        if self.error is not None:
            raise self.error
        if not self.answers:
            raise LlmError("The fake model has no answer left")
        return self.answers.pop(0)
