import logging
import os
from collections.abc import Iterator, Mapping, Sequence
from contextlib import contextmanager
from dataclasses import dataclass
from typing import Final

from fastapi import FastAPI
from opentelemetry import context as otel_context
from opentelemetry import metrics, trace
from opentelemetry._logs import set_logger_provider
from opentelemetry.exporter.otlp.proto.http._log_exporter import OTLPLogExporter
from opentelemetry.exporter.otlp.proto.http.metric_exporter import OTLPMetricExporter
from opentelemetry.exporter.otlp.proto.http.trace_exporter import OTLPSpanExporter
from opentelemetry.instrumentation.fastapi import FastAPIInstrumentor
from opentelemetry.instrumentation.httpx import HTTPXClientInstrumentor
from opentelemetry.instrumentation.logging.handler import LoggingHandler
from opentelemetry.instrumentation.psycopg import PsycopgInstrumentor
from opentelemetry.sdk._logs import LoggerProvider, LogRecordProcessor
from opentelemetry.sdk._logs.export import (
    BatchLogRecordProcessor,
    LogRecordExporter,
    SimpleLogRecordProcessor,
)
from opentelemetry.sdk.metrics import MeterProvider
from opentelemetry.sdk.metrics.export import MetricReader, PeriodicExportingMetricReader
from opentelemetry.sdk.resources import SERVICE_NAME, Resource
from opentelemetry.sdk.trace import SpanProcessor, TracerProvider
from opentelemetry.sdk.trace.export import BatchSpanProcessor, SimpleSpanProcessor, SpanExporter
from opentelemetry.trace import Span, SpanKind
from opentelemetry.trace.propagation.tracecontext import TraceContextTextMapPropagator

ENDPOINT_VARIABLE: Final = "OTEL_EXPORTER_OTLP_ENDPOINT"
TRACEPARENT: Final = "traceparent"
METRIC_EXPORT_INTERVAL_MS: Final = 15_000
EXCLUDED_URLS: Final = "/health$"
INSTRUMENTATION_NAME: Final = "petportal_service"
UNKNOWN_SERVICE_PREFIX: Final = "unknown_service"

propagator = TraceContextTextMapPropagator()
tracer = trace.get_tracer(INSTRUMENTATION_NAME)
meter = metrics.get_meter(INSTRUMENTATION_NAME)
consumed_messages = meter.create_counter(
    "petportal.kafka.consumed_messages", unit="{message}", description="Kafka messages handled, by outcome"
)


@dataclass(frozen=True, slots=True)
class Exporters:
    spans: SpanExporter
    metrics: MetricReader
    logs: LogRecordExporter
    batch: bool = True


@dataclass(frozen=True, slots=True)
class Telemetry:
    tracer_provider: TracerProvider
    meter_provider: MeterProvider
    logger_provider: LoggerProvider
    log_handler: LoggingHandler

    def instrument_app(self, app: FastAPI) -> None:
        FastAPIInstrumentor.instrument_app(
            app,
            tracer_provider=self.tracer_provider,
            meter_provider=self.meter_provider,
            excluded_urls=EXCLUDED_URLS,
        )

    def attach_log_handler(self) -> None:
        root = logging.getLogger()
        if self.log_handler not in root.handlers:
            root.addHandler(self.log_handler)

    def flush(self) -> None:
        self.tracer_provider.force_flush()
        self.logger_provider.force_flush()


class Holder:
    active: Telemetry | None = None


def telemetry_enabled(environ: Mapping[str, str]) -> bool:
    return bool(environ.get(ENDPOINT_VARIABLE, "").strip())


def otlp_exporters() -> Exporters:
    return Exporters(
        spans=OTLPSpanExporter(),
        metrics=PeriodicExportingMetricReader(
            OTLPMetricExporter(), export_interval_millis=METRIC_EXPORT_INTERVAL_MS
        ),
        logs=OTLPLogExporter(),
    )


def service_resource(default_name: str) -> Resource:
    detected = Resource.create()
    name = str(detected.attributes.get(SERVICE_NAME, ""))
    if name and not name.startswith(UNKNOWN_SERVICE_PREFIX):
        return detected
    return detected.merge(Resource({SERVICE_NAME: default_name}))


def span_processor(exporters: Exporters) -> SpanProcessor:
    return BatchSpanProcessor(exporters.spans) if exporters.batch else SimpleSpanProcessor(exporters.spans)


def log_processor(exporters: Exporters) -> LogRecordProcessor:
    if exporters.batch:
        return BatchLogRecordProcessor(exporters.logs)
    return SimpleLogRecordProcessor(exporters.logs)


def not_from_exporters(record: logging.LogRecord) -> bool:
    return not record.name.startswith("opentelemetry")


def instrument_libraries(tracer_provider: TracerProvider, meter_provider: MeterProvider) -> None:
    httpx_instrumentor = HTTPXClientInstrumentor()
    if not httpx_instrumentor.is_instrumented_by_opentelemetry:
        httpx_instrumentor.instrument(tracer_provider=tracer_provider, meter_provider=meter_provider)
    psycopg_instrumentor = PsycopgInstrumentor()
    if not psycopg_instrumentor.is_instrumented_by_opentelemetry:
        psycopg_instrumentor.instrument(
            tracer_provider=tracer_provider, meter_provider=meter_provider, enable_commenter=False
        )


def start_telemetry(
    service_name: str, environ: Mapping[str, str] | None = None, exporters: Exporters | None = None
) -> Telemetry | None:
    if Holder.active is not None:
        return Holder.active
    if exporters is None:
        if not telemetry_enabled(os.environ if environ is None else environ):
            return None
        exporters = otlp_exporters()
    resource = service_resource(service_name)
    tracer_provider = TracerProvider(resource=resource)
    tracer_provider.add_span_processor(span_processor(exporters))
    meter_provider = MeterProvider(resource=resource, metric_readers=[exporters.metrics])
    logger_provider = LoggerProvider(resource=resource)
    logger_provider.add_log_record_processor(log_processor(exporters))
    trace.set_tracer_provider(tracer_provider)
    metrics.set_meter_provider(meter_provider)
    set_logger_provider(logger_provider)
    instrument_libraries(tracer_provider, meter_provider)
    handler = LoggingHandler(logger_provider=logger_provider)
    handler.addFilter(not_from_exporters)
    Holder.active = Telemetry(tracer_provider, meter_provider, logger_provider, handler)
    return Holder.active


def current_traceparent() -> str | None:
    carrier: dict[str, str] = {}
    propagator.inject(carrier)
    return carrier.get(TRACEPARENT)


def header_value(headers: Sequence[tuple[str, bytes]] | None, name: str) -> str | None:
    for key, value in headers or ():
        if key.lower() == name and value:
            try:
                return value.decode("ascii")
            except UnicodeDecodeError:
                return None
    return None


def traceparent_headers(traceparent: str | None) -> list[tuple[str, bytes]] | None:
    if not traceparent:
        return None
    return [(TRACEPARENT, traceparent.encode("ascii"))]


def parent_context(traceparent: str | None) -> otel_context.Context:
    if not traceparent:
        return otel_context.Context()
    return propagator.extract({TRACEPARENT: traceparent}, context=otel_context.Context())


@contextmanager
def consumer_span(topic: str, traceparent: str | None) -> Iterator[Span]:
    with tracer.start_as_current_span(
        f"{topic} process",
        context=parent_context(traceparent),
        kind=SpanKind.CONSUMER,
        attributes={
            "messaging.system": "kafka",
            "messaging.operation.type": "process",
            "messaging.destination.name": topic,
        },
    ) as span:
        yield span


@contextmanager
def internal_span(name: str) -> Iterator[Span]:
    with tracer.start_as_current_span(name, context=otel_context.Context()) as span:
        yield span
