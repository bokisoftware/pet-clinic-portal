from collections.abc import Awaitable, Callable
from typing import Final, Literal

from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse

from petportal_service.kafka_consumer import ConsumerState, ConsumerStatus
from petportal_service.models import CamelModel

type ServiceStatus = Literal["ok", "degraded", "down"]
type DatabaseStatus = Literal["up", "down"]

HEALTHY_CONSUMER_STATES: Final = (ConsumerState.CONNECTED, ConsumerState.DISABLED)
SUMMARY: Final = "Liveness and dependency state (no auth)"


class KafkaHealth(CamelModel):
    state: str
    last_error: str | None
    processed: int
    skipped: int
    duplicates: int


class ServiceHealth(CamelModel):
    status: ServiceStatus
    database: DatabaseStatus
    kafka: KafkaHealth


def service_health(database_up: bool, consumer: ConsumerStatus) -> ServiceHealth:
    kafka_ok = consumer.state in HEALTHY_CONSUMER_STATES
    return ServiceHealth(
        status="down" if not database_up else ("ok" if kafka_ok else "degraded"),
        database="up" if database_up else "down",
        kafka=KafkaHealth(
            state=consumer.state.value,
            last_error=consumer.last_error,
            processed=consumer.processed,
            skipped=consumer.skipped,
            duplicates=consumer.duplicates,
        ),
    )


def health_router(
    service_name: str,
    report: Callable[[Request], Awaitable[ServiceHealth]],
    response_model: type[ServiceHealth],
) -> APIRouter:
    router = APIRouter(tags=["health"])

    async def health(request: Request) -> JSONResponse:
        result = await report(request)
        return JSONResponse(
            status_code=503 if result.status == "down" else 200,
            content=result.model_dump(mode="json", by_alias=True),
        )

    for path in ("/health", f"/api/{service_name}/health"):
        router.add_api_route(
            path,
            health,
            methods=["GET"],
            response_model=response_model,
            summary=SUMMARY,
            include_in_schema=False,
        )
    return router
