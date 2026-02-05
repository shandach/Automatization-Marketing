"""RecurringSchedule model for repeating campaigns (EXPERIMENTAL)."""

import enum
from datetime import datetime
from sqlalchemy import String, DateTime, Boolean, Enum, ForeignKey, JSON
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class RecurrenceType(str, enum.Enum):
    """Recurrence type for scheduled campaigns."""
    DAILY = "daily"
    WEEKLY = "weekly"
    MONTHLY = "monthly"
    CUSTOM = "custom"


class RecurringSchedule(Base):
    """
    Recurring schedule for campaigns.
    
    EXPERIMENTAL FEATURE - can be disabled via ENABLE_RECURRING_CAMPAIGNS flag.
    """
    
    __tablename__ = "recurring_schedules"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    
    # Schedule configuration
    recurrence_type: Mapped[RecurrenceType] = mapped_column(
        Enum(RecurrenceType, values_callable=lambda x: [e.value for e in x]),
        nullable=False
    )
    cron_expression: Mapped[str] = mapped_column(String(100), nullable=False)
    
    # Post template (JSON with content_text, media_type, media_url)
    post_template: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    
    # State
    is_enabled: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    next_run_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)
    last_run_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    
    # Foreign Keys
    campaign_id: Mapped[int] = mapped_column(
        ForeignKey("campaigns.id", ondelete="CASCADE"), unique=True, nullable=False
    )
    
    # Timestamps
    created_at: Mapped[datetime] = mapped_column(DateTime, default=datetime.utcnow, nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, default=datetime.utcnow, onupdate=datetime.utcnow, nullable=False
    )
    
    # Relationships
    campaign = relationship("Campaign", back_populates="recurring_schedule", lazy="selectin")
    
    def __repr__(self) -> str:
        return f"<RecurringSchedule {self.recurrence_type.value} ({self.cron_expression})>"
