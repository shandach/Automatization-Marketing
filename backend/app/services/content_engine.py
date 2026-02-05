"""Content Engine service for managing content and duplicates."""

import logging
from datetime import datetime, timedelta
from typing import Optional

from sqlalchemy import select, and_, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import async_session_maker
from app.models.post import Post, PostStatus
from app.utils.duplicates import generate_content_hash

logger = logging.getLogger(__name__)


class ContentEngineService:
    """Service for content management and duplicate prevention."""
    
    _instance: Optional["ContentEngineService"] = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    async def check_content_freshness(
        self,
        db: AsyncSession,
        days_threshold: int = 30,
    ) -> list[Post]:
        """
        Find posts with outdated content based on creation date.
        
        Returns:
            List of posts older than threshold
        """
        cutoff = datetime.utcnow() - timedelta(days=days_threshold)
        
        result = await db.execute(
            select(Post)
            .where(
                and_(
                    Post.status == PostStatus.DRAFT,
                    Post.created_at < cutoff,
                )
            )
            .order_by(Post.created_at.asc())
        )
        
        return list(result.scalars().all())
    
    async def find_duplicate_candidates(
        self,
        db: AsyncSession,
        content: str,
        similarity_threshold: float = 0.9,
    ) -> list[Post]:
        """
        Find posts with similar content.
        Currently uses exact hash match.
        
        TODO: Implement fuzzy matching for better duplicate detection
        """
        content_hash = generate_content_hash(content)
        
        result = await db.execute(
            select(Post).where(Post.content_hash == content_hash)
        )
        
        return list(result.scalars().all())
    
    async def get_content_stats(self, db: AsyncSession) -> dict:
        """Get content statistics."""
        stats = {}
        
        # Total posts
        total_result = await db.execute(select(func.count(Post.id)))
        stats["total_posts"] = total_result.scalar()
        
        # Unique content hashes
        unique_result = await db.execute(
            select(func.count(func.distinct(Post.content_hash)))
        )
        stats["unique_content"] = unique_result.scalar()
        
        # Posts by media type
        from app.models.post import MediaType
        for media_type in MediaType:
            result = await db.execute(
                select(func.count(Post.id)).where(Post.media_type == media_type)
            )
            stats[f"media_{media_type.value}"] = result.scalar()
        
        # Calculate duplicate percentage
        if stats["total_posts"] > 0:
            stats["duplicate_percentage"] = round(
                (1 - stats["unique_content"] / stats["total_posts"]) * 100, 2
            )
        else:
            stats["duplicate_percentage"] = 0
        
        return stats
    
    async def cleanup_old_drafts(
        self,
        db: AsyncSession,
        days_threshold: int = 90,
    ) -> int:
        """
        Archive or delete old draft posts.
        
        Returns:
            Number of posts affected
        """
        cutoff = datetime.utcnow() - timedelta(days=days_threshold)
        
        result = await db.execute(
            select(Post)
            .where(
                and_(
                    Post.status == PostStatus.DRAFT,
                    Post.created_at < cutoff,
                )
            )
        )
        old_drafts = result.scalars().all()
        
        for post in old_drafts:
            post.status = PostStatus.CANCELLED
        
        await db.commit()
        
        return len(old_drafts)


# Global instance
content_engine_service = ContentEngineService()


def get_content_engine() -> ContentEngineService:
    """Get content engine service instance."""
    return content_engine_service
