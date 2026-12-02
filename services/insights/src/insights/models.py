import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB, UUID

from petportal_service.projection import processed_events_table

metadata = sa.MetaData()


appointments = sa.Table(
    "appointments",
    metadata,
    sa.Column("appointment_id", UUID(as_uuid=True), primary_key=True),
    sa.Column("clinic_id", UUID(as_uuid=True), nullable=False),
    sa.Column("clinic_name", sa.Text(), nullable=True),
    sa.Column("clinic_timezone", sa.Text(), nullable=False),
    sa.Column("pet_id", UUID(as_uuid=True), nullable=False),
    sa.Column("owner_user_id", UUID(as_uuid=True), nullable=False),
    sa.Column("vet_user_id", UUID(as_uuid=True), nullable=False),
    sa.Column("species", sa.Text(), nullable=False),
    sa.Column("pet_birth_date", sa.Date(), nullable=True),
    sa.Column("booked_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("starts_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("ends_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("status", sa.Text(), nullable=False),
    sa.Column("status_rank", sa.SmallInteger(), nullable=False),
    sa.Column("status_time", sa.DateTime(timezone=True), nullable=False),
    sa.Column("reason", sa.Text(), nullable=False),
    sa.Column("urgency", sa.Text(), nullable=True),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    sa.Index("appointments_clinic_starts_idx", "clinic_id", "starts_at"),
    sa.Index("appointments_owner_idx", "owner_user_id"),
    sa.Index("appointments_pet_idx", "pet_id"),
    sa.Index("appointments_starts_idx", "starts_at"),
)


clinics = sa.Table(
    "clinics",
    metadata,
    sa.Column("clinic_id", UUID(as_uuid=True), primary_key=True),
    sa.Column("name", sa.Text(), nullable=True),
    sa.Column("timezone", sa.Text(), nullable=False),
    sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
)


weights = sa.Table(
    "weights",
    metadata,
    sa.Column("record_id", UUID(as_uuid=True), primary_key=True),
    sa.Column("pet_id", UUID(as_uuid=True), nullable=False),
    sa.Column("clinic_id", UUID(as_uuid=True), nullable=False),
    sa.Column("owner_user_id", UUID(as_uuid=True), nullable=False),
    sa.Column("kg", sa.Float(), nullable=False),
    sa.Column("measured_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
    sa.Index("weights_pet_measured_idx", "pet_id", "measured_at"),
)


processed_events = processed_events_table(metadata)


insight_outbox = sa.Table(
    "insight_outbox",
    metadata,
    sa.Column("insight_key", sa.Text(), primary_key=True),
    sa.Column("event_id", UUID(as_uuid=True), nullable=False),
    sa.Column("topic", sa.Text(), nullable=False),
    sa.Column("event_type", sa.Text(), nullable=False),
    sa.Column("envelope", JSONB(), nullable=False),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("attempts", sa.Integer(), nullable=False),
    sa.Column("next_attempt_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("last_error", sa.Text(), nullable=True),
    sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
    sa.Column("traceparent", sa.Text(), nullable=True),
    sa.Index(
        "insight_outbox_pending_idx",
        "next_attempt_at",
        postgresql_where=sa.text("published_at IS NULL"),
    ),
)


model_runs = sa.Table(
    "model_runs",
    metadata,
    sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
    sa.Column("trained_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("rows", sa.Integer(), nullable=False),
    sa.Column("holdout_rows", sa.Integer(), nullable=False),
    sa.Column("auc", sa.Float(), nullable=True),
    sa.Column("positive_rate", sa.Float(), nullable=False),
    sa.Column("features", JSONB(), nullable=False),
)
