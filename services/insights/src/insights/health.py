from fastapi import Request

from insights.dependencies import get_runtime
from petportal_service.health import ServiceHealth, health_router, service_health


class HealthResponse(ServiceHealth):
    model_trained: bool
    outbox_pending: int | None


async def health_report(request: Request) -> HealthResponse:
    runtime = get_runtime(request)
    database_up = await runtime.database_up()
    return HealthResponse(
        **service_health(database_up, runtime.consumer_status).model_dump(),
        model_trained=runtime.registry.model is not None,
        outbox_pending=await runtime.outbox_pending() if database_up else None,
    )


router = health_router("insights", health_report, HealthResponse)
