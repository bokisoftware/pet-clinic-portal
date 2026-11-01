from typing import Final

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import BYTEA, JSONB, UUID

DEFAULT_TEMPLATE_INDEX: Final = "templates_one_default_idx"

metadata = sa.MetaData()

pets = sa.Table(
    "pets",
    metadata,
    sa.Column("pet_id", UUID(as_uuid=True), primary_key=True),
    sa.Column("clinic_id", UUID(as_uuid=True), nullable=False),
    sa.Column("owner_user_id", UUID(as_uuid=True), nullable=False),
    sa.Column("name", sa.Text(), nullable=False),
    sa.Column("species", sa.Text(), nullable=False),
    sa.Column("archived_at", sa.DateTime(timezone=True), nullable=True),
    sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
)

appointments = sa.Table(
    "appointments",
    metadata,
    sa.Column("appointment_id", UUID(as_uuid=True), primary_key=True),
    sa.Column("pet_id", UUID(as_uuid=True), nullable=False),
    sa.Column("clinic_id", UUID(as_uuid=True), nullable=False),
    sa.Column("clinic_name", sa.Text(), nullable=True),
    sa.Column("owner_user_id", UUID(as_uuid=True), nullable=False),
    sa.Column("vet_user_id", UUID(as_uuid=True), nullable=False),
    sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("status", sa.Text(), nullable=False),
    sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
    sa.Index("appointments_pet_idx", "pet_id"),
    sa.Index("appointments_clinic_idx", "clinic_id", "event_time"),
)

processed_events = sa.Table(
    "processed_events",
    metadata,
    sa.Column("event_id", UUID(as_uuid=True), primary_key=True),
    sa.Column("event_type", sa.Text(), nullable=False),
    sa.Column("processed_at", sa.DateTime(timezone=True), nullable=False),
)

files = sa.Table(
    "files",
    metadata,
    sa.Column("id", UUID(as_uuid=True), primary_key=True),
    sa.Column("clinic_id", UUID(as_uuid=True), nullable=False),
    sa.Column("pet_id", UUID(as_uuid=True), nullable=False),
    sa.Column("appointment_id", UUID(as_uuid=True), nullable=True),
    sa.Column("title", sa.Text(), nullable=False),
    sa.Column("filename", sa.Text(), nullable=False),
    sa.Column("content_type", sa.Text(), nullable=False),
    sa.Column("kind", sa.Text(), nullable=False),
    sa.Column("size_bytes", sa.Integer(), nullable=False),
    sa.Column("sha256", sa.Text(), nullable=False),
    sa.Column("data", BYTEA(), nullable=False),
    sa.Column("preview", BYTEA(), nullable=True),
    sa.Column("thumbnail", BYTEA(), nullable=True),
    sa.Column("dicom_modality", sa.Text(), nullable=True),
    sa.Column("dicom_body_part", sa.Text(), nullable=True),
    sa.Column("dicom_study_date", sa.Date(), nullable=True),
    sa.Column("uploaded_by_user_id", UUID(as_uuid=True), nullable=False),
    sa.Column("uploaded_by_role", sa.Text(), nullable=False),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    sa.Index("files_pet_created_idx", "pet_id", "created_at"),
    sa.Index("files_appointment_idx", "appointment_id"),
)

letterheads = sa.Table(
    "letterheads",
    metadata,
    sa.Column("clinic_id", UUID(as_uuid=True), primary_key=True),
    sa.Column("clinic_name", sa.Text(), nullable=False),
    sa.Column("address_lines", JSONB(), nullable=False),
    sa.Column("phone", sa.Text(), nullable=False),
    sa.Column("email", sa.Text(), nullable=False),
    sa.Column("website", sa.Text(), nullable=False),
    sa.Column("accent_color", sa.Text(), nullable=False),
    sa.Column("footer", sa.Text(), nullable=False),
    sa.Column("logo", BYTEA(), nullable=True),
    sa.Column("logo_content_type", sa.Text(), nullable=True),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
)

templates = sa.Table(
    "templates",
    metadata,
    sa.Column("id", UUID(as_uuid=True), primary_key=True),
    sa.Column("clinic_id", UUID(as_uuid=True), nullable=False),
    sa.Column("kind", sa.Text(), nullable=False),
    sa.Column("name", sa.Text(), nullable=False),
    sa.Column("is_default", sa.Boolean(), nullable=False),
    sa.Column("intro", sa.Text(), nullable=False),
    sa.Column("closing", sa.Text(), nullable=False),
    sa.Column("sections", JSONB(), nullable=False),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    sa.Index("templates_clinic_kind_idx", "clinic_id", "kind"),
    sa.Index(
        DEFAULT_TEMPLATE_INDEX,
        "clinic_id",
        "kind",
        unique=True,
        postgresql_where=sa.text("is_default"),
    ),
)
