import logging
import threading
from collections.abc import Callable, Iterator
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import ClassVar

import httpx
import pytest
from opentelemetry import trace
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.sdk.metrics.export import PeriodicExportingMetricReader
from opentelemetry.sdk.resources import SERVICE_NAME

from petportal_service.kafka_consumer import ConsumerStatus, KafkaProjectionConsumer
from petportal_service.telemetry import (
    Holder,
    current_traceparent,
    internal_span,
    otlp_exporters,
    parent_context,
    service_resource,
    start_telemetry,
    telemetry_enabled,
    traceparent_headers,
)
from petportal_service.testing.telemetry import InMemoryHolder, InMemoryTelemetry, in_memory_telemetry
from tests.helpers import TRACE_ID, TRACEPARENT
from tests.unit.test_kafka_consumer import Message, RecordingProcessor


def test_telemetry_is_off_without_an_endpoint(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setattr(Holder, "active", None)
    assert telemetry_enabled({}) is False
    assert telemetry_enabled({"OTEL_EXPORTER_OTLP_ENDPOINT": "  "}) is False
    assert telemetry_enabled({"OTEL_EXPORTER_OTLP_ENDPOINT": "http://collector:4318"}) is True
    assert start_telemetry("svc", environ={}) is None


def test_endpoint_builds_otlp_exporters(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("OTEL_EXPORTER_OTLP_ENDPOINT", "http://collector:4318")
    exporters = otlp_exporters()
    assert isinstance(exporters.spans, OTLPSpanExporter)
    assert isinstance(exporters.metrics, PeriodicExportingMetricReader)
    shutdowns: list[Callable[[], object]] = [
        exporters.spans.shutdown,
        exporters.metrics.shutdown,
        exporters.logs.shutdown,
    ]
    for shutdown in shutdowns:
        shutdown()


def test_service_name_comes_from_otel_service_name(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("OTEL_SERVICE_NAME", raising=False)
    monkeypatch.setenv("OTEL_RESOURCE_ATTRIBUTES", "deployment.environment=local")
    resource = service_resource("insights")
    assert resource.attributes[SERVICE_NAME] == "insights"
    assert resource.attributes["deployment.environment"] == "local"
    monkeypatch.setenv("OTEL_SERVICE_NAME", "insights-blue")
    assert service_resource("insights").attributes[SERVICE_NAME] == "insights-blue"


def test_started_telemetry_is_reused(otel: InMemoryTelemetry) -> None:
    assert start_telemetry("other") is otel.telemetry
    assert in_memory_telemetry("other") is otel


def test_in_memory_refuses_foreign_telemetry(
    monkeypatch: pytest.MonkeyPatch, otel: InMemoryTelemetry
) -> None:
    monkeypatch.setattr(InMemoryHolder, "active", None)
    with pytest.raises(RuntimeError):
        in_memory_telemetry("other")


def test_traceparent_is_empty_outside_a_span(otel: InMemoryTelemetry) -> None:
    assert current_traceparent() is None
    assert traceparent_headers(None) is None


def test_traceparent_carries_the_current_span(otel: InMemoryTelemetry) -> None:
    with internal_span("enqueue") as span:
        traceparent = current_traceparent()
    context = span.get_span_context()
    assert traceparent is not None
    assert traceparent.startswith(f"00-{context.trace_id:032x}-{context.span_id:016x}-")
    assert traceparent_headers(traceparent) == [("traceparent", traceparent.encode())]


def test_internal_spans_start_new_traces(otel: InMemoryTelemetry) -> None:
    outer = otel.telemetry.tracer_provider.get_tracer("test")
    with (
        outer.start_as_current_span("outer", context=parent_context(TRACEPARENT)),
        internal_span("retrain") as span,
    ):
        assert span.get_span_context().trace_id != TRACE_ID


class RecordingHandler(BaseHTTPRequestHandler):
    seen: ClassVar[list[str | None]] = []

    def do_GET(self) -> None:
        RecordingHandler.seen.append(self.headers.get("traceparent"))
        self.send_response(200)
        self.send_header("Content-Length", "0")
        self.end_headers()

    def log_message(self, format: str, *args: object) -> None:
        return None


@pytest.fixture
def upstream() -> Iterator[str]:
    server = ThreadingHTTPServer(("127.0.0.1", 0), RecordingHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    yield f"http://127.0.0.1:{server.server_address[1]}"
    server.shutdown()
    server.server_close()


async def test_outbound_httpx_calls_are_traced_and_carry_traceparent(
    otel: InMemoryTelemetry, upstream: str
) -> None:
    RecordingHandler.seen.clear()
    async with httpx.AsyncClient() as client:
        with internal_span("caller"):
            assert (await client.get(f"{upstream}/thing")).status_code == 200
    [client_span] = [span for span in otel.finished_spans() if span.kind is trace.SpanKind.CLIENT]
    assert client_span.context is not None
    [sent] = RecordingHandler.seen
    assert sent is not None
    assert f"{client_span.context.span_id:016x}" in sent


def test_logs_are_exported_with_trace_ids(otel: InMemoryTelemetry) -> None:
    otel.telemetry.attach_log_handler()
    otel.telemetry.attach_log_handler()
    root = logging.getLogger()
    assert root.handlers.count(otel.telemetry.log_handler) == 1
    logger = logging.getLogger("shared.telemetry.test")
    with internal_span("logging") as span:
        logger.warning("inside a span", extra={"widget": "a"})
    logging.getLogger("opentelemetry.exporter.test").warning("exporter noise")
    otel.telemetry.flush()
    records = [entry.log_record for entry in otel.logs.get_finished_logs()]
    [record] = [record for record in records if record.body == "inside a span"]
    assert record.trace_id == span.get_span_context().trace_id
    assert not any(record.body == "exporter noise" for record in records)
    root.removeHandler(otel.telemetry.log_handler)


async def test_consumer_counts_messages(otel: InMemoryTelemetry) -> None:
    consumer = KafkaProjectionConsumer(RecordingProcessor(), lambda: None, ConsumerStatus())
    await consumer.handle(Message(b"{}"))
    data = otel.metrics.get_metrics_data()
    assert data is not None
    names = [
        metric.name
        for resource in data.resource_metrics
        for scope in resource.scope_metrics
        for metric in scope.metrics
    ]
    assert "petportal.kafka.consumed_messages" in names
