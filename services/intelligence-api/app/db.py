import os
import uuid
from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, String, Uuid, create_engine, func
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, sessionmaker
from sqlalchemy.types import JSON


class Base(DeclarativeBase):
    pass


class SpeedTest(Base):
    __tablename__ = "speed_tests"
    owner: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True)
    measured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    payload: Mapped[dict] = mapped_column(JSON)


class ReportShare(Base):
    __tablename__ = "report_shares"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    owner: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
    payload: Mapped[dict] = mapped_column(JSON)


class RegisteredAgent(Base):
    __tablename__ = "registered_agents"
    id: Mapped[uuid.UUID] = mapped_column(Uuid, primary_key=True, default=uuid.uuid4)
    owner: Mapped[uuid.UUID] = mapped_column(Uuid, index=True)
    name: Mapped[str] = mapped_column(String(80))
    credential_hash: Mapped[str] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    last_seen: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class MonitoringSample(Base):
    __tablename__ = "monitoring_samples"
    agent_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("registered_agents.id", ondelete="CASCADE"), primary_key=True
    )
    measured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), primary_key=True)
    payload: Mapped[dict] = mapped_column(JSON)


engine = (
    create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True) if os.getenv("DATABASE_URL") else None
)
Session = sessionmaker(bind=engine, expire_on_commit=False)
