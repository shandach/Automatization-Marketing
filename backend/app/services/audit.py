
from sqlalchemy.ext.asyncio import AsyncSession
from app.models.audit_log import AuditLog

async def log_action(
    db: AsyncSession,
    user_id: int,
    action: str,
    entity_type: str,
    entity_id: int | None = None,
    changes: dict | None = None,
    ip_address: str | None = None,
    user_agent: str | None = None,
) -> AuditLog:
    """
    Log a user action to the audit log.
    
    Args:
        db: Database session
        user_id: ID of the user performing the action
        action: Name of the action (e.g., "create", "update", "delete", "login")
        entity_type: Type of entity being affected (e.g., "user", "post", "campaign")
        entity_id: ID of the entity being affected
        changes: Dictionary of changes (e.g., {"old": {...}, "new": {...}})
        ip_address: IP address of the user
        user_agent: User agent string
    """
    audit_log = AuditLog(
        user_id=user_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        changes=changes,
        ip_address=ip_address,
        user_agent=user_agent
    )
    
    db.add(audit_log)
    # We don't commit here to allow the caller to commit as part of a transaction
    # or commit explicitly if needed.
    return audit_log
