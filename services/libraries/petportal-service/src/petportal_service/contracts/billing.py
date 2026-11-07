from __future__ import annotations

from datetime import date
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, Field


class InvoiceLineResponse(BaseModel):
    id: UUID
    code: str | None = None
    description: str
    quantity: int
    unit_price_cents: Annotated[int, Field(alias="unitPriceCents")]
    total_cents: Annotated[int, Field(alias="totalCents")]


class PaymentResponse(BaseModel):
    id: UUID
    method: str
    reference: str
    amount_cents: Annotated[int, Field(alias="amountCents")]
    currency: str
    paid_at: Annotated[AwareDatetime, Field(alias="paidAt")]


class InvoiceDetailResponse(BaseModel):
    id: UUID
    number: str
    status: Literal["draft", "issued", "paid", "void"]
    clinic_id: Annotated[UUID, Field(alias="clinicId")]
    clinic_name: Annotated[str | None, Field(alias="clinicName")] = None
    pet_id: Annotated[UUID, Field(alias="petId")]
    pet_name: Annotated[str, Field(alias="petName")]
    owner_user_id: Annotated[UUID, Field(alias="ownerUserId")]
    appointment_id: Annotated[UUID, Field(alias="appointmentId")]
    follow_up_of_invoice_id: Annotated[UUID | None, Field(alias="followUpOfInvoiceId")] = None
    service_date: Annotated[date, Field(alias="serviceDate")]
    total_cents: Annotated[int, Field(alias="totalCents")]
    currency: str
    created_at: Annotated[AwareDatetime, Field(alias="createdAt")]
    issued_at: Annotated[AwareDatetime | None, Field(alias="issuedAt")] = None
    paid_at: Annotated[AwareDatetime | None, Field(alias="paidAt")] = None
    voided_at: Annotated[AwareDatetime | None, Field(alias="voidedAt")] = None
    lines: list[InvoiceLineResponse]
    payment: PaymentResponse | None = None
