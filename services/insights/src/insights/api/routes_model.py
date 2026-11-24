from typing import Annotated

from fastapi import APIRouter, Depends

from insights.analytics.no_show_features import FEATURE_NAMES, GLOBAL_NO_SHOW_PRIOR
from insights.api.dependencies import ConnectionDep, RuntimeDep
from insights.api.schemas import ModelResponse
from insights.db.repository import latest_model_run
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import error_responses

router = APIRouter(tags=["model"])


@router.get(
    "/model",
    response_model=ModelResponse,
    summary="No-show model metadata (latest training run)",
    responses=error_responses(401, 403, 503),
)
async def get_model_metadata(
    principal: Annotated[Principal, Depends(require_roles("vet", "admin"))],
    runtime: RuntimeDep,
    connection: ConnectionDep,
) -> ModelResponse:
    trained = runtime.registry.model is not None
    run = await latest_model_run(connection)
    features = list(run["features"]) if run else list(FEATURE_NAMES)
    if principal.demo is not None:
        return ModelResponse(
            trained=trained,
            trained_at=None,
            rows=None,
            holdout_rows=None,
            auc=None,
            positive_rate=None,
            features=features,
            fallback=None if trained else "clinic_base_rate",
            global_prior=GLOBAL_NO_SHOW_PRIOR,
            untrained_reason=None,
        )
    insufficient = runtime.registry.last_insufficient
    return ModelResponse(
        trained=trained,
        trained_at=run["trained_at"] if run else None,
        rows=run["rows"] if run else None,
        holdout_rows=run["holdout_rows"] if run else None,
        auc=run["auc"] if run else None,
        positive_rate=run["positive_rate"] if run else None,
        features=features,
        fallback=None if trained else "clinic_base_rate",
        global_prior=GLOBAL_NO_SHOW_PRIOR,
        untrained_reason=insufficient.reason if insufficient and not trained else None,
    )
