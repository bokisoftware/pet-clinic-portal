import logging
from collections.abc import Callable
from http import HTTPStatus
from typing import Any
from uuid import UUID

import httpx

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
            raise ApiError(502, f"The {what} came back in an unexpected shape") from error
        if not isinstance(body, dict):
            raise ApiError(502, f"The {what} came back in an unexpected shape")
        return body

    async def invoice(self, invoice_id: UUID) -> dict[str, Any]:
        return await self.get_json(f"{self.billing_base_url}/api/billing/invoices/{invoice_id}", "invoice")

    async def report_data(self, appointment_id: UUID) -> dict[str, Any]:
        url = f"{self.api_base_url}/api/v1/internal/appointments/{appointment_id}/report-data"
        return await self.get_json(url, "appointment")

    async def close(self) -> None:
        await self.client.aclose()
