import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import UUID

revision = "0005"
down_revision = "0004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "clinics",
        sa.Column("clinic_id", UUID(as_uuid=True), primary_key=True),
        sa.Column("name", sa.Text(), nullable=True),
        sa.Column("timezone", sa.Text(), nullable=False),
        sa.Column("event_time", sa.DateTime(timezone=True), nullable=False),
    )
    op.execute(
        """
        insert into clinics (clinic_id, name, timezone, event_time)
        select distinct on (clinic_id) clinic_id, clinic_name, clinic_timezone, status_time
        from appointments
        order by clinic_id, status_time desc
        """
    )


def downgrade() -> None:
    op.drop_table("clinics")
