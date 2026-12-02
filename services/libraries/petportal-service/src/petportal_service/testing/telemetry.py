from collections.abc import Callable
from dataclasses import dataclass
from typing import Final

from opentelemetry.sdk._logs.export import InMemoryLogRecordExporter
from opentelemetry.sdk.metrics.export import InMemoryMetricReader
from opentelemetry.sdk.trace import ReadableSpan
from opentelemetry.sdk.trace.export.in_memory_span_exporter import InMemorySpanExporter

from petportal_service.telemetry import Exporters, Holder, Telemetry, start_telemetry


@dataclass(frozen=True, slots=True)
class InMemoryTelemetry:
    telemetry: Telemetry
    spans: InMemorySpanExporter
    metrics: InMemoryMetricReader
    logs: InMemoryLogRecordExporter

    def finished_spans(self) -> list[ReadableSpan]:
        return list(self.spans.get_finished_spans())

    def spans_named(self, name: str) -> list[ReadableSpan]:
        return [span for span in self.finished_spans() if span.name == name]

    def clear(self) -> None:
        self.spans.clear()
        self.logs.clear()


LOG_EXPORTER: Final[Callable[[], InMemoryLogRecordExporter]] = InMemoryLogRecordExporter


class InMemoryHolder:
    active: InMemoryTelemetry | None = None


def in_memory_telemetry(service_name: str) -> InMemoryTelemetry:
    if InMemoryHolder.active is not None:
        return InMemoryHolder.active
    if Holder.active is not None:
        raise RuntimeError("Telemetry already started with other exporters")
    spans = InMemorySpanExporter()
    metrics = InMemoryMetricReader()
    logs = LOG_EXPORTER()
    telemetry = start_telemetry(service_name, exporters=Exporters(spans, metrics, logs, batch=False))
    if telemetry is None:
        raise RuntimeError("Telemetry did not start")
    InMemoryHolder.active = InMemoryTelemetry(telemetry, spans, metrics, logs)
    return InMemoryHolder.active
