"""Campaign schemas for API requests and responses."""

from datetime import datetime
from pydantic import BaseModel, Field

from app.models.campaign import CampaignStatus
from app.models.recurring_schedule import RecurrenceType


class RecurringScheduleCreate(BaseModel):
    """Schema for creating recurring schedule."""
    recurrence_type: RecurrenceType
    cron_expression: str = Field(..., max_length=100)
    post_template: dict = Field(default_factory=dict)


class RecurringScheduleResponse(BaseModel):
    """Schema for recurring schedule response."""
    id: int
    recurrence_type: RecurrenceType
    cron_expression: str
    post_template: dict
    is_enabled: bool
    next_run_at: datetime | None
    last_run_at: datetime | None
    
    class Config:
        from_attributes = True


class CampaignBase(BaseModel):
    """Base campaign schema."""
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None


class CampaignCreate(CampaignBase):
    """Schema for creating a campaign."""
    start_date: datetime | None = None
    end_date: datetime | None = None
    recurring_schedule: RecurringScheduleCreate | None = None


class CampaignUpdate(BaseModel):
    """Schema for updating a campaign."""
    name: str | None = Field(None, min_length=1, max_length=255)
    description: str | None = None
    status: CampaignStatus | None = None
    start_date: datetime | None = None
    end_date: datetime | None = None


class CampaignStats(BaseModel):
    """Schema for campaign statistics."""
    total_posts: int = 0
    published_posts: int = 0
    failed_posts: int = 0
    scheduled_posts: int = 0


class CampaignResponse(CampaignBase):
    """Schema for campaign response."""
    id: int
    status: CampaignStatus
    start_date: datetime | None
    end_date: datetime | None
    created_by: int
    created_at: datetime
    updated_at: datetime
    recurring_schedule: RecurringScheduleResponse | None = None
    stats: CampaignStats | None = None
    
    class Config:
        from_attributes = True
