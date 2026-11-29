import sqlalchemy as sa
from alembic import op

revision = "0002_reports"
down_revision = "0001_core"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "report_shares",
        sa.Column("token_hash", sa.String(64), primary_key=True),
        sa.Column("owner", sa.Uuid(), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
    )
    op.create_index("ix_report_shares_owner", "report_shares", ["owner"])
    op.create_index("ix_report_shares_expires_at", "report_shares", ["expires_at"])


def downgrade():
    op.drop_table("report_shares")
