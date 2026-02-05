"""Monitoring service for system health and alerts."""

import logging
from datetime import datetime, timedelta
from typing import Optional

from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session_maker
from app.models.post import Post, PostStatus
from app.models.campaign import Campaign, CampaignStatus
from app.services.telegram_bot import telegram_bot_service

logger = logging.getLogger(__name__)


class MonitoringService:
    """Service for monitoring system health and sending alerts."""
    
    _instance: Optional["MonitoringService"] = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    async def check_system_health(self) -> dict:
        """
        Perform health checks on the system.
        
        Returns:
            Dictionary with health check results
        """
        results = {
            "timestamp": datetime.utcnow().isoformat(),
            "checks": {},
            "status": "healthy",
        }
        
        # Check Telegram bot
        bot_ok, bot_info = await telegram_bot_service.test_connection()
        results["checks"]["telegram_bot"] = {
            "status": "ok" if bot_ok else "error",
            "info": bot_info,
        }
        if not bot_ok:
            results["status"] = "unhealthy"
        
        # Check database and get stats
        async with async_session_maker() as db:
            try:
                # Pending posts count
                pending_result = await db.execute(
                    select(func.count(Post.id)).where(Post.status == PostStatus.SCHEDULED)
                )
                pending_count = pending_result.scalar()
                
                # Failed posts in last 24 hours
                cutoff = datetime.utcnow() - timedelta(hours=24)
                failed_result = await db.execute(
                    select(func.count(Post.id)).where(
                        and_(
                            Post.status == PostStatus.FAILED,
                            Post.updated_at >= cutoff,
                        )
                    )
                )
                failed_count = failed_result.scalar()
                
                # Published posts in last 24 hours
                published_result = await db.execute(
                    select(func.count(Post.id)).where(
                        and_(
                            Post.status == PostStatus.PUBLISHED,
                            Post.published_at >= cutoff,
                        )
                    )
                )
                published_count = published_result.scalar()
                
                results["checks"]["database"] = {
                    "status": "ok",
                    "pending_posts": pending_count,
                    "failed_last_24h": failed_count,
                    "published_last_24h": published_count,
                }
                
                # Alert if too many failures
                if failed_count > 5:
                    results["status"] = "warning"
                    await self.send_health_alert(
                        f"⚠️ High failure rate: {failed_count} failed posts in the last 24 hours."
                    )
                
            except Exception as e:
                results["checks"]["database"] = {
                    "status": "error",
                    "error": str(e),
                }
                results["status"] = "unhealthy"
        
        return results
    
    async def check_empty_queue(self) -> bool:
        """
        Check if publication queue is empty and alert.
        
        Returns:
            True if queue has posts, False if empty
        """
        async with async_session_maker() as db:
            result = await db.execute(
                select(func.count(Post.id)).where(Post.status == PostStatus.SCHEDULED)
            )
            count = result.scalar()
            
            if count == 0:
                await self.send_health_alert(
                    "📭 Publication queue is empty. No scheduled posts."
                )
                return False
            
            return True
    
    async def get_statistics(self) -> dict:
        """Get comprehensive system statistics."""
        async with async_session_maker() as db:
            stats = {}
            
            # Posts by status
            for status in PostStatus:
                result = await db.execute(
                    select(func.count(Post.id)).where(Post.status == status)
                )
                stats[f"posts_{status.value}"] = result.scalar()
            
            # Campaigns by status
            for status in CampaignStatus:
                result = await db.execute(
                    select(func.count(Campaign.id)).where(Campaign.status == status)
                )
                stats[f"campaigns_{status.value}"] = result.scalar()
            
            # Posts today
            today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
            result = await db.execute(
                select(func.count(Post.id)).where(
                    and_(
                        Post.status == PostStatus.PUBLISHED,
                        Post.published_at >= today,
                    )
                )
            )
            stats["published_today"] = result.scalar()
            
            return stats
    
    async def send_health_alert(self, message: str) -> bool:
        """Send a health/monitoring alert."""
        return await telegram_bot_service.send_alert(message)


# Global instance
monitoring_service = MonitoringService()


def get_monitoring() -> MonitoringService:
    """Get monitoring service instance."""
    return monitoring_service
