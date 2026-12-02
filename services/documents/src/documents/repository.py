from dataclasses import dataclass
from datetime import date, datetime
from typing import Any, Literal, TypedDict
from uuid import UUID

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncConnection

from documents.models import DEFAULT_TEMPLATE_INDEX, appointments, files, letterheads, pets, templates
from documents.pdfs.kinds import TemplateKind
from documents.pdfs.render import Letterhead

type FileBlob = Literal["data", "preview", "thumbnail"]


@dataclass(frozen=True, slots=True)
class PetRow:
    pet_id: UUID
    clinic_id: UUID
    owner_user_id: UUID
    name: str
    species: str


@dataclass(frozen=True, slots=True)
class AppointmentRow:
    appointment_id: UUID
    pet_id: UUID
    clinic_id: UUID
    owner_user_id: UUID


@dataclass(frozen=True, slots=True)
class FileRow:
    id: UUID
    clinic_id: UUID
    pet_id: UUID
    appointment_id: UUID | None
    title: str
    filename: str
    content_type: str
    kind: str
    size_bytes: int
    has_preview: bool
    has_thumbnail: bool
    dicom_modality: str | None
    dicom_body_part: str | None
    dicom_study_date: date | None
    uploaded_by_user_id: UUID
    uploaded_by_role: str
    created_at: datetime


@dataclass(frozen=True, slots=True)
class NewFile:
    id: UUID
    clinic_id: UUID
    pet_id: UUID
    appointment_id: UUID | None
    title: str
    filename: str
    content_type: str
    kind: str
    sha256: str
    data: bytes
    preview: bytes | None
    thumbnail: bytes | None
    dicom_modality: str | None
    dicom_body_part: str | None
    dicom_study_date: date | None
    uploaded_by_user_id: UUID
    uploaded_by_role: str
    created_at: datetime


@dataclass(frozen=True, slots=True)
class TemplateRow:
    id: UUID
    clinic_id: UUID
    kind: TemplateKind
    name: str
    is_default: bool
    intro: str
    closing: str
    sections: tuple[str, ...]
    created_at: datetime
    updated_at: datetime


class TemplateChanges(TypedDict, total=False):
    name: str
    is_default: bool
    intro: str
    closing: str
    sections: list[str]


@dataclass(frozen=True, slots=True)
class LetterheadText:
    clinic_name: str
    address_lines: list[str]
    phone: str
    email: str
    website: str
    accent_color: str
    footer: str


FILE_COLUMNS = (
    files.c.id,
    files.c.clinic_id,
    files.c.pet_id,
    files.c.appointment_id,
    files.c.title,
    files.c.filename,
    files.c.content_type,
    files.c.kind,
    files.c.size_bytes,
    (files.c.preview.is_not(None)).label("has_preview"),
    (files.c.thumbnail.is_not(None)).label("has_thumbnail"),
    files.c.dicom_modality,
    files.c.dicom_body_part,
    files.c.dicom_study_date,
    files.c.uploaded_by_user_id,
    files.c.uploaded_by_role,
    files.c.created_at,
)


def file_row(row: sa.Row[Any]) -> FileRow:
    return FileRow(**row._mapping)


async def pet_by_id(connection: AsyncConnection, pet_id: UUID) -> PetRow | None:
    row = (
        await connection.execute(
            sa.select(
                pets.c.pet_id, pets.c.clinic_id, pets.c.owner_user_id, pets.c.name, pets.c.species
            ).where(pets.c.pet_id == pet_id)
        )
    ).first()
    if row is not None:
        return PetRow(**row._mapping)
    latest = (
        await connection.execute(
            sa.select(appointments.c.pet_id, appointments.c.clinic_id, appointments.c.owner_user_id)
            .where(appointments.c.pet_id == pet_id)
            .order_by(appointments.c.event_time.desc())
            .limit(1)
        )
    ).first()
    if latest is None:
        return None
    return PetRow(
        pet_id=latest.pet_id,
        clinic_id=latest.clinic_id,
        owner_user_id=latest.owner_user_id,
        name="",
        species="",
    )


async def appointment_by_id(connection: AsyncConnection, appointment_id: UUID) -> AppointmentRow | None:
    row = (
        await connection.execute(
            sa.select(
                appointments.c.appointment_id,
                appointments.c.pet_id,
                appointments.c.clinic_id,
                appointments.c.owner_user_id,
            ).where(appointments.c.appointment_id == appointment_id)
        )
    ).first()
    return AppointmentRow(**row._mapping) if row is not None else None


async def latest_clinic_name(connection: AsyncConnection, clinic_id: UUID) -> str:
    name = await connection.scalar(
        sa.select(appointments.c.clinic_name)
        .where(appointments.c.clinic_id == clinic_id, appointments.c.clinic_name.is_not(None))
        .order_by(appointments.c.event_time.desc())
        .limit(1)
    )
    return str(name) if name else ""


async def insert_file(connection: AsyncConnection, new: NewFile) -> FileRow:
    values = {field: getattr(new, field) for field in NewFile.__slots__}
    await connection.execute(sa.insert(files).values(**values, size_bytes=len(new.data)))
    found = await file_by_id(connection, new.id)
    if found is None:
        raise RuntimeError("inserted file is missing")
    return found


async def file_by_id(connection: AsyncConnection, file_id: UUID) -> FileRow | None:
    row = (await connection.execute(sa.select(*FILE_COLUMNS).where(files.c.id == file_id))).first()
    return file_row(row) if row is not None else None


async def files_for_pet(connection: AsyncConnection, pet_id: UUID) -> list[FileRow]:
    rows = await connection.execute(
        sa.select(*FILE_COLUMNS).where(files.c.pet_id == pet_id).order_by(files.c.created_at.desc())
    )
    return [file_row(row) for row in rows]


async def files_for_appointment(connection: AsyncConnection, appointment_id: UUID) -> list[FileRow]:
    rows = await connection.execute(
        sa.select(*FILE_COLUMNS)
        .where(files.c.appointment_id == appointment_id)
        .order_by(files.c.created_at.desc())
    )
    return [file_row(row) for row in rows]


async def file_bytes(connection: AsyncConnection, file_id: UUID, column: FileBlob) -> bytes | None:
    value = await connection.scalar(sa.select(files.c[column]).where(files.c.id == file_id))
    return bytes(value) if value is not None else None


async def delete_file(connection: AsyncConnection, file_id: UUID) -> None:
    await connection.execute(sa.delete(files).where(files.c.id == file_id))


def to_letterhead(row: sa.Row[Any]) -> Letterhead:
    return Letterhead(
        clinic_name=str(row.clinic_name),
        address_lines=[str(line) for line in row.address_lines],
        phone=str(row.phone),
        email=str(row.email),
        website=str(row.website),
        accent_color=str(row.accent_color),
        footer=str(row.footer),
        logo=bytes(row.logo) if row.logo is not None else None,
        logo_content_type=row.logo_content_type,
    )


async def saved_letterhead(connection: AsyncConnection, clinic_id: UUID) -> Letterhead | None:
    row = (
        await connection.execute(sa.select(letterheads).where(letterheads.c.clinic_id == clinic_id))
    ).first()
    return to_letterhead(row) if row is not None else None


async def save_letterhead(
    connection: AsyncConnection, clinic_id: UUID, text: LetterheadText, now: datetime
) -> None:
    values = {field: getattr(text, field) for field in LetterheadText.__slots__}
    statement = insert(letterheads).values(clinic_id=clinic_id, updated_at=now, **values)
    statement = statement.on_conflict_do_update(
        index_elements=[letterheads.c.clinic_id],
        set_={key: statement.excluded[key] for key in (*values, "updated_at")},
    )
    await connection.execute(statement)


async def set_logo(
    connection: AsyncConnection, clinic_id: UUID, logo: bytes | None, content_type: str | None, now: datetime
) -> bool:
    result = await connection.execute(
        sa.update(letterheads)
        .where(letterheads.c.clinic_id == clinic_id)
        .values(logo=logo, logo_content_type=content_type, updated_at=now)
        .returning(letterheads.c.clinic_id)
    )
    return result.first() is not None


def template_row(row: sa.Row[Any]) -> TemplateRow:
    return TemplateRow(**{**row._mapping, "sections": tuple(row.sections)})


async def templates_for(connection: AsyncConnection, clinic_id: UUID) -> list[TemplateRow]:
    rows = await connection.execute(
        sa.select(templates)
        .where(templates.c.clinic_id == clinic_id)
        .order_by(templates.c.kind, templates.c.is_default.desc(), templates.c.name)
    )
    return [template_row(row) for row in rows]


async def template_by_id(connection: AsyncConnection, template_id: UUID) -> TemplateRow | None:
    row = (await connection.execute(sa.select(templates).where(templates.c.id == template_id))).first()
    return template_row(row) if row is not None else None


async def default_template(connection: AsyncConnection, clinic_id: UUID, kind: str) -> TemplateRow | None:
    row = (
        await connection.execute(
            sa.select(templates).where(
                templates.c.clinic_id == clinic_id, templates.c.kind == kind, templates.c.is_default
            )
        )
    ).first()
    return template_row(row) if row is not None else None


async def clear_default(connection: AsyncConnection, clinic_id: UUID, kind: str) -> None:
    await connection.execute(
        sa.update(templates)
        .where(templates.c.clinic_id == clinic_id, templates.c.kind == kind, templates.c.is_default)
        .values(is_default=False)
    )


class DefaultTemplateConflictError(Exception):
    pass


def is_default_conflict(error: sa.exc.IntegrityError) -> bool:
    diag = getattr(error.orig, "diag", None)
    return getattr(diag, "constraint_name", None) == DEFAULT_TEMPLATE_INDEX


async def write_template(connection: AsyncConnection, statement: sa.Executable) -> None:
    try:
        await connection.execute(statement)
    except sa.exc.IntegrityError as error:
        if is_default_conflict(error):
            raise DefaultTemplateConflictError from error
        raise


async def insert_template(connection: AsyncConnection, new: TemplateRow) -> None:
    values = {field: getattr(new, field) for field in TemplateRow.__slots__}
    await write_template(
        connection, sa.insert(templates).values(**{**values, "sections": list(new.sections)})
    )


async def update_template(
    connection: AsyncConnection, template_id: UUID, changes: TemplateChanges, now: datetime
) -> None:
    await write_template(
        connection,
        sa.update(templates).where(templates.c.id == template_id).values(**changes, updated_at=now),
    )


async def delete_template(connection: AsyncConnection, template_id: UUID) -> None:
    await connection.execute(sa.delete(templates).where(templates.c.id == template_id))
