import sqlalchemy as sa
from alembic import op

revision = "0001_core"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "speed_tests",
        sa.Column("owner", sa.Uuid(), primary_key=True),
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("measured_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("payload", sa.JSON(), nullable=False),
    )
    op.create_index("ix_speed_tests_owner_measured", "speed_tests", ["owner", "measured_at"])
    op.create_table(
        "registered_agents",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("owner", sa.Uuid(), nullable=False),
        sa.Column("name", sa.String(80), nullable=False),
        sa.Column("credential_hash", sa.String(64), nullable=False, unique=True),
        sa.Column(
            "created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()
        ),
        sa.Column("last_seen", sa.DateTime(timezone=True)),
    )
    op.create_index("ix_registered_agents_owner", "registered_agents", ["owner"])
    op.create_table(
        "monitoring_samples",
        sa.Column(
            "agent_id",
            sa.Uuid(),
            sa.ForeignKey("registered_agents.id", ondelete="CASCADE"),
            primary_key=True,
        ),
        sa.Column("measured_at", sa.DateTime(timezone=True), primary_key=True),
        sa.Column("payload", sa.JSON(), nullable=False),
    )


def downgrade():
    op.drop_table("monitoring_samples")
    op.drop_table("registered_agents")
    op.drop_table("speed_tests")
