import logging
from collections.abc import Callable
from http import HTTPStatus
from typing import Any, Final
from uuid import UUID

import httpx
from pydantic import BaseModel, ValidationError

from documents.upstream.schemas import Invoice, ReportData
from petportal_service.auth import service_token
from petportal_service.contracts.billing import InvoiceDetailResponse
from petportal_service.errors import ApiError, not_found

logger = logging.getLogger(__name__)


class Upstream:
    def __init__(
        self,
        api_base_url: str,
        billing_base_url: str,
        token: Callable[[], str],
        timeout_seconds: float,
        transport: httpx.AsyncBaseTransport | None = None,
    ) -> None:
        self.api_base_url = api_base_url.rstrip("/")
        self.billing_base_url = billing_base_url.rstrip("/")
        self.token = token
        self.client = httpx.AsyncClient(timeout=timeout_seconds, transport=transport)

    async def get_json(self, url: str, what: str) -> dict[str, Any]:
        try:
            response = await self.client.get(url, headers={"authorization": f"Bearer {self.token()}"})
        except httpx.HTTPError as error:
            logger.warning("upstream unreachable", extra={"url": url, "error": str(error)})
            raise ApiError(502, f"The {what} could not be loaded") from error
        if response.status_code == HTTPStatus.NOT_FOUND:
            raise not_found(f"{what.capitalize()} not found")
        if response.status_code != HTTPStatus.OK:
            logger.warning("upstream error", extra={"url": url, "status": response.status_code})
            raise ApiError(502, f"The {what} could not be loaded")
        try:
            body = response.json()
        except ValueError as error:
            logger.warning("upstream answered with invalid JSON", extra={"url": url})
            raise ApiError(502, f"The {what} could not be loaded") from error
        if not isinstance(body, dict):
            raise ApiError(502, f"The {what} could not be loaded")
        return body

    async def get_model[Model: BaseModel](self, url: str, what: str, model: type[Model]) -> Model:
        body = await self.get_json(url, what)
        try:
            return model.model_validate(body)
        except ValidationError as error:
            logger.warning(
                "upstream answer does not match the contract", extra={"url": url, "error": str(error)}
            )
            raise ApiError(502, f"The {what} came back in an unexpected shape") from error

    async def invoice(self, invoice_id: UUID) -> Invoice:
        url = f"{self.billing_base_url}/api/billing/invoices/{invoice_id}"
        return await self.get_model(url, "invoice", InvoiceDetailResponse)

    async def report_data(self, appointment_id: UUID) -> ReportData:
        url = f"{self.api_base_url}/api/v1/internal/appointments/{appointment_id}/report-data"
        return await self.get_model(url, "appointment", ReportData)

    async def close(self) -> None:
        await self.client.aclose()


SERVICE_SUBJECT: Final = "00000000-0000-4000-8000-00000000a002"


def documents_service_token(secret: str, now: int) -> str:
    return service_token(secret, now, SERVICE_SUBJECT)
