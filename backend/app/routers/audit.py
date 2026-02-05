
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, desc
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.database import get_db
from app.models.audit_log import AuditLog
from app.models.user import User, UserRole
from app.schemas.audit import AuditLogResponse
from app.utils.security import require_role

router = APIRouter(prefix="/audit", tags=["Audit"])

@router.get("/", response_model=list[AuditLogResponse])
async def list_audit_logs(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN))],
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    user_id: int | None = None,
    action: str | None = None,
    entity_type: str | None = None,
) -> list[AuditLogResponse]:
    """
    List audit logs with filtering and pagination.
    Only accessible by Admins.
    """
    query = select(AuditLog).options(selectinload(AuditLog.user)).order_by(desc(AuditLog.created_at))
    
    if user_id:
        query = query.where(AuditLog.user_id == user_id)
    if action:
        query = query.where(AuditLog.action == action)
    if entity_type:
        query = query.where(AuditLog.entity_type == entity_type)
        
    query = query.limit(limit).offset(offset)
    
    result = await db.execute(query)
    logs = result.scalars().all()
    
    # Transform to schema ensuring user info is populated
    response_logs = []
    for log in logs:
        log_dict = {
            "id": log.id,
            "action": log.action,
            "entity_type": log.entity_type,
            "entity_id": log.entity_id,
            "changes": log.changes,
            "ip_address": log.ip_address,
            "user_agent": log.user_agent,
            "user_id": log.user_id,
            "created_at": log.created_at,
            "username": log.user.username if log.user else "Unknown",
            "user_full_name": log.user.full_name if log.user else None
        }
        response_logs.append(AuditLogResponse(**log_dict))
        
    return response_logs
