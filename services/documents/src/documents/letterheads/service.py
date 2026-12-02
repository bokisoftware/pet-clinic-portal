from dataclasses import dataclass
from datetime import datetime
from typing import Final
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncConnection

from documents import repository
from documents.dependencies import ensure_editor, ensure_reader
from documents.files.sniff import sniff_image
from documents.pdfs.render import DEFAULT_ACCENT, Letterhead
from documents.repository import LetterheadText
from documents.safety import UploadSafety
from petportal_service.auth import Principal, refuse_demo_upload
from petportal_service.errors import ApiError, not_found
from petportal_service.upload_limit import too_large_message

MAX_LOGO_BYTES: Final = 2 * 1024 * 1024


async def stored(connection: AsyncConnection, clinic_id: UUID) -> Letterhead:
    saved = await repository.saved_letterhead(connection, clinic_id)
    if saved is None:
        raise not_found("Letterhead not found")
    return saved


async def letterhead_of(connection: AsyncConnection, principal: Principal, clinic_id: UUID) -> Letterhead:
    ensure_reader(principal, clinic_id)
    saved = await repository.saved_letterhead(connection, clinic_id)
    if saved is not None:
        return saved
    return Letterhead(
        clinic_name=await repository.latest_clinic_name(connection, clinic_id), accent_color=DEFAULT_ACCENT
    )


async def save_letterhead(
    connection: AsyncConnection, principal: Principal, clinic_id: UUID, text: LetterheadText, now: datetime
) -> Letterhead:
    ensure_editor(principal, clinic_id)
    await repository.save_letterhead(connection, clinic_id, text, now)
    return await stored(connection, clinic_id)


@dataclass(frozen=True, slots=True)
class NewLogo:
    data: bytes
    safety: UploadSafety
    now: datetime


async def replace_logo(
    connection: AsyncConnection, principal: Principal, clinic_id: UUID, logo: NewLogo
) -> Letterhead:
    refuse_demo_upload(principal)
    ensure_editor(principal, clinic_id)
    if len(logo.data) > MAX_LOGO_BYTES:
        raise ApiError(413, too_large_message(MAX_LOGO_BYTES, "logo"))
    content_type = sniff_image(logo.data)
    if content_type is None:
        raise ApiError(415, "Upload the logo as PNG or JPEG")
    await logo.safety.check(logo.data)
    if not await repository.set_logo(connection, clinic_id, logo.data, content_type, logo.now):
        raise not_found("Save the letterhead before adding a logo")
    return await stored(connection, clinic_id)


async def logo_of(connection: AsyncConnection, principal: Principal, clinic_id: UUID) -> tuple[bytes, str]:
    ensure_reader(principal, clinic_id)
    saved = await repository.saved_letterhead(connection, clinic_id)
    if saved is None or saved.logo is None or saved.logo_content_type is None:
        raise not_found("No logo")
    return saved.logo, saved.logo_content_type


async def remove_logo(
    connection: AsyncConnection, principal: Principal, clinic_id: UUID, now: datetime
) -> None:
    ensure_editor(principal, clinic_id)
    if not await repository.set_logo(connection, clinic_id, None, None, now):
        raise not_found("No letterhead")
