"""Post schemas for API requests and responses."""

from datetime import datetime
from pydantic import BaseModel, Field

from app.models.post import PostStatus, MediaType


class PostBase(BaseModel):
    """Base post schema."""
    content_text: str = Field(..., min_length=1, max_length=4096)
    media_type: MediaType = MediaType.NONE
    media_url: str | None = Field(None, max_length=500)


class PostCreate(PostBase):
    """Schema for creating a post."""
    channel_id: int
    campaign_id: int | None = None
    scheduled_at: datetime | None = None
    is_recurring: bool = False


class PostUpdate(BaseModel):
    """Schema for updating a post."""
    content_text: str | None = Field(None, min_length=1, max_length=4096)
    media_type: MediaType | None = None
    media_url: str | None = Field(None, max_length=500)
    scheduled_at: datetime | None = None
    status: PostStatus | None = None


class PostResponse(PostBase):
    """Schema for post response."""
    id: int
    content_hash: str
    status: PostStatus
    error_message: str | None
    retry_count: int
    scheduled_at: datetime | None
    published_at: datetime | None
    is_recurring: bool
    recurring_end_date: datetime | None
    channel_id: int
    campaign_id: int | None
    created_by: int
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True


class PostScheduleRequest(BaseModel):
    """Schema for scheduling a post."""
    scheduled_at: datetime


class DuplicateCheckResponse(BaseModel):
    """Response for duplicate content check."""
    is_duplicate: bool
    existing_post_id: int | None = None
    message: str
