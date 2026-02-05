"""Duplicate detection utilities."""

import hashlib
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.post import Post


def generate_content_hash(content: str) -> str:
    """
    Generate SHA-256 hash of content for duplicate detection.
    Normalizes content by stripping whitespace and converting to lowercase.
    """
    normalized = content.strip().lower()
    return hashlib.sha256(normalized.encode("utf-8")).hexdigest()


async def check_duplicate_content(
    db: AsyncSession,
    content: str,
    exclude_post_id: int | None = None,
) -> tuple[bool, int | None]:
    """
    Check if content already exists in the database.
    
    Args:
        db: Database session
        content: Post content to check
        exclude_post_id: Optional post ID to exclude from check (for updates)
    
    Returns:
        Tuple of (is_duplicate, existing_post_id)
    """
    content_hash = generate_content_hash(content)
    
    query = select(Post).where(Post.content_hash == content_hash)
    
    if exclude_post_id:
        query = query.where(Post.id != exclude_post_id)
    
    result = await db.execute(query)
    existing_post = result.scalar_one_or_none()
    
    if existing_post:
        return True, existing_post.id
    
    return False, None


async def find_similar_posts(
    db: AsyncSession,
    content: str,
    limit: int = 5,
) -> list[Post]:
    """
    Find posts with similar content.
    Currently uses exact hash match.
    Could be extended with fuzzy matching in the future.
    """
    content_hash = generate_content_hash(content)
    
    result = await db.execute(
        select(Post)
        .where(Post.content_hash == content_hash)
        .limit(limit)
    )
    
    return list(result.scalars().all())
