"""Post model for scheduled publications."""

import enum
import hashlib
from datetime import datetime
from sqlalchemy import String, DateTime, Text, Enum, ForeignKey, Integer, Boolean
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class PostStatus(str, enum.Enum):
    """Post publication status."""
    DRAFT = "draft"
    SCHEDULED = "scheduled"
    PUBLISHING = "publishing"
    PUBLISHED = "published"
    FAILED = "failed"
    CANCELLED = "cancelled"


class MediaType(str, enum.Enum):
    """Media type for posts."""
    NONE = "none"
    PHOTO = "photo"
    VIDEO = "video"
    DOCUMENT = "document"
    ANIMATION = "animation"


class Post(Base):
    """Post model for Telegram publications."""
    
    __tablename__ = "posts"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    
    # Content
    content_text: Mapped[str] = mapped_column(Text, nullable=False)
    content_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False, index=True)
    media_type: Mapped[MediaType] = mapped_column(
        Enum(MediaType, values_callable=lambda x: [e.value for e in x]),
        default=MediaType.NONE,
        nullable=False
    )
    media_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    
    # Status
    status: Mapped[PostStatus] = mapped_column(
        Enum(PostStatus, values_callable=lambda x: [e.value for e in x]),
        default=PostStatus.DRAFT,
        nullable=False,
        index=True
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    retry_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    
    # Scheduling
    scheduled_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)
    published_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    
    # Recurring post fields
    is_recurring: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    recurring_end_date: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    
    # Foreign Keys
    channel_id: Mapped[int] = mapped_column(ForeignKey("channels.id"), nullable=False, index=True)
    campaign_id: Mapped[int | None] = mapped_column(ForeignKey("campaigns.id"), nullable=True, index=True)
    created_by: Mapped[int] = mapped_column(ForeignKey("users.id"), nullable=False, index=True)
    
    # Timestamps
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )
    
    # Relationships
    channel = relationship("Channel", back_populates="posts", lazy="selectin")
    campaign = relationship("Campaign", back_populates="posts", lazy="selectin")
    created_by_user = relationship("User", back_populates="posts", lazy="selectin")
    
    @staticmethod
    def generate_content_hash(content: str) -> str:
        """Generate SHA-256 hash of content for duplicate detection."""
        return hashlib.sha256(content.strip().lower().encode()).hexdigest()
    
    def __repr__(self) -> str:
        return f"<Post {self.id} ({self.status.value})>"
