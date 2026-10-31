import json
import logging

import pytest

from insights.logging_setup import JsonFormatter, configure_logging
from insights.settings import Settings


def test_json_formatter_includes_extra_fields_and_exceptions() -> None:
    formatter = JsonFormatter()
    record = logging.LogRecord("insights.test", logging.WARNING, __file__, 1, "hello %s", ("world",), None)
    record.eventId = "abc"
    entry = json.loads(formatter.format(record))
    assert entry["message"] == "hello world"
    assert entry["level"] == "warning"
    assert entry["eventId"] == "abc"
    try:
        raise ValueError("boom")
    except ValueError:
        import sys

        failing = logging.LogRecord("x", logging.ERROR, __file__, 1, "failed", None, sys.exc_info())
    assert "ValueError: boom" in json.loads(formatter.format(failing))["exception"]


def test_configure_logging_routes_uvicorn_through_root() -> None:
    configure_logging("debug")
    root = logging.getLogger()
    assert isinstance(root.handlers[0].formatter, JsonFormatter)
    assert logging.getLogger("uvicorn.access").propagate is True
    configure_logging("info")


def test_settings_read_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("JWT_SECRET", "s3cret")
    monkeypatch.setenv("AI_TIMEOUT_SECONDS", "12.5")
    monkeypatch.setenv("KAFKA_BOOTSTRAP_SERVERS", "broker:9092")
    settings = Settings()
    assert settings.jwt_secret.get_secret_value() == "s3cret"
    assert settings.ai_timeout_seconds == 12.5
    assert settings.kafka_bootstrap_servers == "broker:9092"
    assert settings.ai_base_url == "http://llm:8080/v1"
    assert settings.ai_chat_model == "chat"
    assert settings.ai_reasoning_effort == "low"
    assert settings.database_url.endswith("/insights")
