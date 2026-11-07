from fastapi import Request

from documents.api.dependencies import get_runtime
from petportal_service.health import ServiceHealth, health_router, service_health


async def health_report(request: Request) -> ServiceHealth:
    runtime = get_runtime(request)
    return service_health(await runtime.database_up(), runtime.consumer_status)


router = health_router("documents", health_report, ServiceHealth)
