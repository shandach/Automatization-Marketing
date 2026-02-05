
from datetime import datetime
from typing import Any
from pydantic import BaseModel

class AuditLogResponse(BaseModel):
    """Schema for audit log response."""
    id: int
    action: str
    entity_type: str
    entity_id: int | None
    changes: dict[str, Any] | None
    ip_address: str | None
    user_agent: str | None
    user_id: int
    created_at: datetime
    
    # User info (joined)
    username: str | None = None
    user_full_name: str | None = None

    class Config:
        from_attributes = True
