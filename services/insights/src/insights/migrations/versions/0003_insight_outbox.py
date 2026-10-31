import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB, UUID

revision = "0003"
down_revision = "0002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "insight_outbox",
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
    )
    op.create_index(
        "insight_outbox_pending_idx",
        "insight_outbox",
        ["next_attempt_at"],
        postgresql_where=sa.text("published_at IS NULL"),
    )
    op.execute(
        "INSERT INTO insight_outbox (insight_key, event_id, topic, event_type, envelope, created_at, "
        "attempts, next_attempt_at, published_at) SELECT insight_key, event_id, 'petportal.insights', "
        "event_type, '{}'::jsonb, published_at, 0, published_at, published_at FROM published_insights"
    )
    op.drop_table("published_insights")


def downgrade() -> None:
    op.create_table(
        "published_insights",
        sa.Column("insight_key", sa.Text(), primary_key=True),
        sa.Column("event_id", UUID(as_uuid=True), nullable=False),
        sa.Column("event_type", sa.Text(), nullable=False),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.drop_table("insight_outbox")
