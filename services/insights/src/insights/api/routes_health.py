from fastapi import APIRouter
from fastapi.responses import JSONResponse

from insights.api.dependencies import RuntimeDep
from insights.api.schemas import HealthResponse, KafkaHealth
from insights.runtime import Runtime
from petportal_service.kafka_consumer import ConsumerState

router = APIRouter(tags=["health"])


async def health_report(runtime: Runtime) -> HealthResponse:
    database_up = await runtime.database_up()
    status = runtime.consumer_status
    kafka_ok = status.state in (ConsumerState.CONNECTED, ConsumerState.DISABLED)
    overall = "down" if not database_up else ("ok" if kafka_ok else "degraded")
    return HealthResponse(
        status=overall,
        database="up" if database_up else "down",
        kafka=KafkaHealth(
            state=status.state.value,
            last_error=status.last_error,
            processed=status.processed,
            skipped=status.skipped,
            duplicates=status.duplicates,
        ),
        model_trained=runtime.registry.model is not None,
        outbox_pending=await runtime.outbox_pending() if database_up else None,
    )


async def health_response(runtime: Runtime) -> JSONResponse:
    report = await health_report(runtime)
    return JSONResponse(
        status_code=503 if report.status == "down" else 200,
        content=report.model_dump(mode="json", by_alias=True),
    )


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Liveness and dependency state (no auth)",
    include_in_schema=False,
)
async def health(runtime: RuntimeDep) -> JSONResponse:
    return await health_response(runtime)


@router.get(
    "/api/insights/health",
    include_in_schema=False,
    response_model=HealthResponse,
    summary="Liveness and dependency state (no auth)",
)
async def get_health(runtime: RuntimeDep) -> JSONResponse:
    return await health_response(runtime)
