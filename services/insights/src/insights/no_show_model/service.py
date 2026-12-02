from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncConnection

from insights.no_show_model.features import FEATURE_NAMES
from insights.no_show_model.model import ModelMetadata
from insights.no_show_model.registry import ModelRegistry
from insights.repository import latest_model_run


@dataclass(frozen=True, slots=True)
class ModelInfo:
    trained: bool
    run: ModelMetadata | None
    features: tuple[str, ...]
    untrained_reason: str | None


async def model_info(
    connection: AsyncConnection, registry: ModelRegistry, *, with_figures: bool
) -> ModelInfo:
    trained = registry.model is not None
    run = await latest_model_run(connection)
    insufficient = registry.last_insufficient
    return ModelInfo(
        trained=trained,
        run=run if with_figures else None,
        features=run.features if run else tuple(FEATURE_NAMES),
        untrained_reason=insufficient.reason if with_figures and insufficient and not trained else None,
    )
