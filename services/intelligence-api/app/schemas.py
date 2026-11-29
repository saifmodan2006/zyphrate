from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, FiniteFloat

Metric = Annotated[FiniteFloat, Field(ge=0, le=100_000)]
Percent = Annotated[FiniteFloat, Field(ge=0, le=100)]


class Measurement(BaseModel):
    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)
    id: UUID
    timestamp: AwareDatetime
    server: str = Field(min_length=1, max_length=100)
    serverId: str = Field(min_length=1, max_length=100)
    mode: Literal["quick", "standard", "expert", "saver"]
    downloadMbps: Metric
    uploadMbps: Metric
    idleMs: Metric
    jitterMs: Metric
    downloadLoadedMs: Metric | None = None
    uploadLoadedMs: Metric | None = None
    packetLossPercent: Percent | None = None
    confidence: Literal["standard", "limited"]
    limitations: list[Annotated[str, Field(max_length=250)]] = Field(default_factory=list, max_length=10)


class AnalysisInput(BaseModel):
    results: list[Measurement] = Field(min_length=1, max_length=366)


class PlanInput(AnalysisInput):
    downloadPlan: Annotated[Metric, Field(ge=0.1)]
    uploadPlan: Annotated[Metric, Field(ge=0.1)]


class DNSInput(BaseModel):
    domain: str = Field(min_length=1, max_length=253, pattern=r"^[A-Za-z0-9][A-Za-z0-9.-]*[A-Za-z0-9.]$")
    record: Literal["A", "AAAA", "MX", "TXT"] = "A"


class CopilotInput(BaseModel):
    question: Literal["slow", "latency", "gaming"]
    measurement: Measurement


class DeviceInput(BaseModel):
    name: str = Field(min_length=1, max_length=80, pattern=r"^[\w .-]+$")


class ProbeInput(BaseModel):
    timestamp: AwareDatetime
    latencyMs: Metric | None = None
    available: bool


class StoredProbe(ProbeInput):
    received: datetime


class HeatPoint(BaseModel):
    x: Percent
    y: Percent
    signal: Annotated[FiniteFloat, Field(ge=-120, le=-10)]


class HeatmapInput(BaseModel):
    points: list[HeatPoint] = Field(min_length=3, max_length=500)
