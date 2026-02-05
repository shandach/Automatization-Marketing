"""Channel schemas for API requests and responses."""

from datetime import datetime
from pydantic import BaseModel, Field


class ChannelBase(BaseModel):
    """Base channel schema."""
    telegram_id: str = Field(..., max_length=100)
    name: str = Field(..., min_length=1, max_length=255)
    description: str | None = None
    invite_link: str | None = Field(None, max_length=255)


class ChannelCreate(ChannelBase):
    """Schema for creating a channel."""
    pass


class ChannelUpdate(BaseModel):
    """Schema for updating a channel."""
    name: str | None = Field(None, min_length=1, max_length=255)
    description: str | None = None
    invite_link: str | None = Field(None, max_length=255)
    is_active: bool | None = None


class ChannelResponse(ChannelBase):
    """Schema for channel response."""
    id: int
    is_active: bool
    created_at: datetime
    updated_at: datetime
    
    class Config:
        from_attributes = True
