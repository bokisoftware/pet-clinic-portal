import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "appointments",
        sa.Column("appointment_id", UUID(as_uuid=True), primary_key=True),
        sa.Column("clinic_id", UUID(as_uuid=True), nullable=False),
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
    )
    op.create_index("appointments_clinic_starts_idx", "appointments", ["clinic_id", "starts_at"])
    op.create_index("appointments_owner_idx", "appointments", ["owner_user_id"])
    op.create_index("appointments_pet_idx", "appointments", ["pet_id"])
    op.create_index("appointments_starts_idx", "appointments", ["starts_at"])
    op.create_table(
        "weights",
        sa.Column("record_id", UUID(as_uuid=True), primary_key=True),
        sa.Column("pet_id", UUID(as_uuid=True), nullable=False),
        sa.Column("clinic_id", UUID(as_uuid=True), nullable=False),
        sa.Column("owner_user_id", UUID(as_uuid=True), nullable=False),
        sa.Column("kg", sa.Float(), nullable=False),
        sa.Column("measured_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("weights_pet_measured_idx", "weights", ["pet_id", "measured_at"])
    op.create_table(
        "processed_events",
        sa.Column("event_id", UUID(as_uuid=True), primary_key=True),
        sa.Column("event_type", sa.Text(), nullable=False),
        sa.Column("processed_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "published_insights",
        sa.Column("insight_key", sa.Text(), primary_key=True),
        sa.Column("event_id", UUID(as_uuid=True), nullable=False),
        sa.Column("event_type", sa.Text(), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "model_runs",
        sa.Column("id", sa.BigInteger(), sa.Identity(), primary_key=True),
        sa.Column("trained_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("rows", sa.Integer(), nullable=False),
        sa.Column("holdout_rows", sa.Integer(), nullable=False),
        sa.Column("auc", sa.Float(), nullable=True),
        sa.Column("positive_rate", sa.Float(), nullable=False),
        sa.Column("features", JSONB(), nullable=False),
    )


def downgrade() -> None:
    for table in ("model_runs", "published_insights", "processed_events", "weights", "appointments"):
        op.drop_table(table)
