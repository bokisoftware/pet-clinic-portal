import json
import logging
import sys
from datetime import UTC, datetime
from typing import Any, Final, override

from opentelemetry import trace

IGNORED_RECORD_ATTRIBUTES: Final = frozenset({"message", "asctime", "taskName", "color_message"})
STANDARD_RECORD_ATTRIBUTES: Final = (
    frozenset(logging.LogRecord("", 0, "", 0, "", None, None).__dict__.keys()) | IGNORED_RECORD_ATTRIBUTES
)
QUIET_LOGGERS: Final = ("aiokafka", "kafka")


def trace_fields() -> dict[str, str]:
    context = trace.get_current_span().get_span_context()
    if not context.is_valid:
        return {}
    return {"traceId": format(context.trace_id, "032x"), "spanId": format(context.span_id, "016x")}


class JsonFormatter(logging.Formatter):
    @override
    def format(self, record: logging.LogRecord) -> str:
        entry: dict[str, Any] = {
            "time": datetime.fromtimestamp(record.created, UTC).isoformat(),
            "level": record.levelname.lower(),
            "logger": record.name,
            "message": record.getMessage(),
            **trace_fields(),
        }
        for key, value in record.__dict__.items():
            if key not in STANDARD_RECORD_ATTRIBUTES and not key.startswith("_"):
                entry[key] = value
        if record.exc_info:
            entry["exception"] = self.formatException(record.exc_info)
        return json.dumps(entry, default=str)


class HealthProbeFilter(logging.Filter):
    @override
    def filter(self, record: logging.LogRecord) -> bool:
        return "/health " not in record.getMessage()


def configure_logging(level: str) -> None:
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(JsonFormatter())
    root = logging.getLogger()
    root.handlers = [handler]
    root.setLevel(level.upper())
    for name in ("uvicorn", "uvicorn.error", "uvicorn.access"):
        named = logging.getLogger(name)
        named.handlers = []
        named.propagate = True
    logging.getLogger("uvicorn.access").addFilter(HealthProbeFilter())
    for name in QUIET_LOGGERS:
        logging.getLogger(name).setLevel(max(logging.WARNING, root.level))
