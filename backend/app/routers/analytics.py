"""Analytics router."""

from datetime import datetime, timedelta
from typing import Annotated, Any

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy import select, func, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.post import Post, PostStatus
from app.models.user import User, UserRole
from app.utils.security import require_role

router = APIRouter(prefix="/analytics", tags=["Analytics"])


class DailyStats(BaseModel):
    date: str
    count: int


class StatusStats(BaseModel):
    status: str
    count: int


class AnalyticsResponse(BaseModel):
    daily_posts: list[DailyStats]
    posts_by_status: list[StatusStats]
    total_posts: int
    active_posts: int


@router.get("/stats", response_model=AnalyticsResponse)
async def get_analytics_stats(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
    days: int = Query(default=30, ge=7, le=90),
) -> AnalyticsResponse:
    """Get aggregated analytics stats."""
    start_date = datetime.utcnow() - timedelta(days=days)
    
    # 1. Daily posts
    # PostgreSQL specific date truncation
    daily_query = (
        select(
            func.to_char(Post.created_at, 'YYYY-MM-DD').label('date'),
            func.count(Post.id).label('count')
        )
        .where(Post.created_at >= start_date)
        .group_by('date')
        .order_by('date')
    )
    
    daily_result = await db.execute(daily_query)
    daily_stats = [
        DailyStats(date=row.date, count=row.count) 
        for row in daily_result.all()
    ]
    
    # 2. Status distribution
    status_query = (
        select(Post.status, func.count(Post.id))
        .group_by(Post.status)
    )
    
    status_result = await db.execute(status_query)
    status_stats = [
        StatusStats(status=row[0], count=row[1]) 
        for row in status_result.all()
    ]
    
    # 3. Totals
    total_posts = sum(s.count for s in status_stats)
    active_posts = sum(
        s.count for s in status_stats 
        if s.status in [PostStatus.PUBLISHED.value, PostStatus.SCHEDULED.value]
    )
    
    return AnalyticsResponse(
        daily_posts=daily_stats,
        posts_by_status=status_stats,
        total_posts=total_posts,
        active_posts=active_posts
    )
