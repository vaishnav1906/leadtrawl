"""
Pydantic schemas for API request/response validation.
"""

from enum import Enum
from typing import Literal, Optional
from pydantic import BaseModel, Field


class JobMode(str, Enum):
    rapid = "rapid"   # Google Maps extraction: any query, contact-ready leads


class JobStatus(str, Enum):
    pending = "pending"
    running = "running"
    completed = "completed"
    failed = "failed"


class StartJobRequest(BaseModel):
    mode: JobMode = JobMode.rapid
    search_query: str = Field(..., min_length=2, max_length=200,
                              description='What to look for, e.g. "cafes in Mumbai"')
    max_leads: int = Field(50, ge=1, le=500, description="Stop extraction after this many leads (1–500)")
    # Export column selection. Only the fixed column set can be chosen.
    column_mode: Literal["all", "include", "exclude"] = Field(
        "all", description="all = standard columns; include = only `columns`; exclude = everything except `columns`"
    )
    columns: list[str] = Field(default_factory=list, description="Column keys for include / exclude mode")
    skip_seen: bool = Field(
        True, description="Skip leads already extracted by earlier jobs (matched by Maps listing / phone)"
    )
    column_names: dict[str, str] = Field(
        default_factory=dict, description="Optional header renames: {column_key: new header}"
    )


class JobResponse(BaseModel):
    id: str
    mode: str
    status: str
    search_query: Optional[str] = None
    created_at: str
    started_at: Optional[str] = None
    completed_at: Optional[str] = None
    error_message: Optional[str] = None
    total_rows: Optional[int] = None
    processed_rows: int = 0
    has_output: bool = False


class LogResponse(BaseModel):
    lines: list[str]
    status: str
