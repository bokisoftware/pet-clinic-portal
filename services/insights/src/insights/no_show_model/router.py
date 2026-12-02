from typing import Annotated

from fastapi import APIRouter, Depends

from insights.dependencies import ConnectionDep, RuntimeDep
from insights.no_show_model.features import GLOBAL_NO_SHOW_PRIOR
from insights.no_show_model.schemas import ModelResponse
from insights.no_show_model.service import ModelInfo, model_info
from petportal_service.auth import Principal, require_roles
from petportal_service.errors import error_responses


def model_response(info: ModelInfo) -> ModelResponse:
    run = info.run
    return ModelResponse(
        trained=info.trained,
        trained_at=run.trained_at if run else None,
        rows=run.rows if run else None,
        holdout_rows=run.holdout_rows if run else None,
        auc=run.auc if run else None,
        positive_rate=run.positive_rate if run else None,
        features=list(info.features),
        fallback=None if info.trained else "clinic_base_rate",
        global_prior=GLOBAL_NO_SHOW_PRIOR,
        untrained_reason=info.untrained_reason,
    )


router = APIRouter(tags=["model"])


@router.get(
    "/model",
    summary="No-show model metadata (latest training run)",
    responses=error_responses(401, 403, 503),
)
async def get_model_metadata(
    principal: Annotated[Principal, Depends(require_roles("vet", "admin"))],
    runtime: RuntimeDep,
    connection: ConnectionDep,
) -> ModelResponse:
    return model_response(await model_info(connection, runtime.registry, with_figures=principal.demo is None))
