import json
import logging
import sys
from datetime import UTC
from uuid import uuid4

import pytest
from pydantic import ValidationError

from petportal_service.clock import system_clock
from petportal_service.envelope import parse_envelope
from petportal_service.logging_setup import JsonFormatter, configure_logging
from petportal_service.telemetry_testing import InMemoryTelemetry


def test_json_formatter_includes_extra_fields_and_exceptions() -> None:
    formatter = JsonFormatter()
    record = logging.LogRecord("shared.test", logging.WARNING, __file__, 1, "hello %s", ("world",), None)
    record.eventId = "abc"
    entry = json.loads(formatter.format(record))
    assert entry["message"] == "hello world"
    assert entry["level"] == "warning"
    assert entry["eventId"] == "abc"
    assert "traceId" not in entry
    try:
        raise ValueError("boom")
    except ValueError:
        failing = logging.LogRecord("x", logging.ERROR, __file__, 1, "failed", None, sys.exc_info())
    assert "ValueError: boom" in json.loads(formatter.format(failing))["exception"]


def test_json_formatter_adds_the_current_trace(otel: InMemoryTelemetry) -> None:
    record = logging.LogRecord("shared.test", logging.INFO, __file__, 1, "inside", None, None)
    with otel.telemetry.tracer_provider.get_tracer("test").start_as_current_span("work") as span:
        entry = json.loads(JsonFormatter().format(record))
    context = span.get_span_context()
    assert entry["traceId"] == format(context.trace_id, "032x")
    assert entry["spanId"] == format(context.span_id, "016x")


def test_configure_logging_routes_uvicorn_through_root() -> None:
    configure_logging("debug")
    root = logging.getLogger()
    assert isinstance(root.handlers[0].formatter, JsonFormatter)
    assert logging.getLogger("uvicorn.access").propagate is True
    assert logging.getLogger("aiokafka").level == logging.WARNING
    configure_logging("info")


def test_system_clock_is_aware() -> None:
    assert system_clock().tzinfo is UTC


def test_envelope_accepts_cloud_events_and_rejects_extras() -> None:
    event = {
        "specversion": "1.0",
        "id": str(uuid4()),
        "source": "/petportal/api",
        "type": "petportal.pet.created.v1",
        "time": "2026-10-01T10:00:00Z",
        "subject": "pet/1",
        "datacontenttype": "application/json",
        "data": {"a": 1},
    }
    assert parse_envelope(json.dumps(event)).subject == "pet/1"
    with pytest.raises(ValidationError):
        parse_envelope(json.dumps({**event, "traceparent": "x"}))
