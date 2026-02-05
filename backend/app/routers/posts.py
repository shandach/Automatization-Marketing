"""Posts management router with duplicate detection."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models.post import Post, PostStatus
from app.models.channel import Channel
from app.models.user import User, UserRole
from app.schemas.post import (
    PostCreate,
    PostResponse,
    PostUpdate,
    PostScheduleRequest,
    DuplicateCheckResponse,
)
from app.utils.security import get_current_user, require_role
from app.utils.duplicates import check_duplicate_content, generate_content_hash

router = APIRouter(prefix="/posts", tags=["Posts"])


@router.post("/check-duplicate", response_model=DuplicateCheckResponse)
async def check_duplicate(
    content: str = Query(..., min_length=1),
    db: Annotated[AsyncSession, Depends(get_db)] = None,
    _: Annotated[User, Depends(get_current_user)] = None,
) -> dict:
    """Check if content is a duplicate."""
    is_duplicate, existing_id = await check_duplicate_content(db, content)
    
    if is_duplicate:
        return {
            "is_duplicate": True,
            "existing_post_id": existing_id,
            "message": f"Duplicate content found. Existing post ID: {existing_id}",
        }
    
    return {
        "is_duplicate": False,
        "existing_post_id": None,
        "message": "Content is unique",
    }


@router.post("/", response_model=PostResponse, status_code=status.HTTP_201_CREATED)
async def create_post(
    post_data: PostCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Post:
    """Create a new post with duplicate detection."""
    # Check channel exists
    result = await db.execute(select(Channel).where(Channel.id == post_data.channel_id))
    if not result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Channel not found",
        )
    
    # Check for duplicates
    is_duplicate, existing_id = await check_duplicate_content(db, post_data.content_text)
    if is_duplicate:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Duplicate content detected. Existing post ID: {existing_id}",
        )
    
    # Create post
    content_hash = generate_content_hash(post_data.content_text)
    
    # Determine recurring end date if applicable
    recurring_end_date = None
    is_recurring = False
    
    if post_data.is_recurring and post_data.scheduled_at and post_data.campaign_id:
        from datetime import timedelta
        from app.models.campaign import Campaign
        
        # Fetch campaign to get end date
        campaign_result = await db.execute(select(Campaign).where(Campaign.id == post_data.campaign_id))
        campaign = campaign_result.scalar_one_or_none()
        
        if campaign:
            end_date = campaign.end_date
            
            # If no end date or end date is too far, limit to 30 days
            limit_date = post_data.scheduled_at + timedelta(days=30)
            if not end_date or end_date > limit_date:
                end_date = limit_date
            
            # Ensure end_date is after start date
            if end_date > post_data.scheduled_at:
                is_recurring = True
                recurring_end_date = end_date

    # Create single post (with or without recurring fields)
    post = Post(
        content_text=post_data.content_text,
        content_hash=content_hash,
        media_type=post_data.media_type,
        media_url=post_data.media_url,
        channel_id=post_data.channel_id,
        campaign_id=post_data.campaign_id,
        created_by=current_user.id,
        scheduled_at=post_data.scheduled_at,
        status=PostStatus.SCHEDULED if post_data.scheduled_at else PostStatus.DRAFT,
        is_recurring=is_recurring,
        recurring_end_date=recurring_end_date,
    )
    
    db.add(post)
    await db.commit()
    await db.refresh(post)
    
    return post


@router.get("/", response_model=list[PostResponse])
async def list_posts(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(get_current_user)],
    status_filter: PostStatus | None = None,
    channel_id: int | None = None,
    campaign_id: int | None = None,
    limit: int = Query(default=50, le=100),
    offset: int = Query(default=0, ge=0),
) -> list[Post]:
    """List posts with optional filters."""
    query = select(Post)
    
    if status_filter:
        query = query.where(Post.status == status_filter)
    if channel_id:
        query = query.where(Post.channel_id == channel_id)
    if campaign_id:
        query = query.where(Post.campaign_id == campaign_id)
    
    query = query.order_by(Post.created_at.desc()).offset(offset).limit(limit)
    
    result = await db.execute(query)
    return list(result.scalars().all())


@router.get("/{post_id}", response_model=PostResponse)
async def get_post(
    post_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(get_current_user)],
) -> Post:
    """Get post by ID."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found",
        )
    
    return post


@router.put("/{post_id}", response_model=PostResponse)
async def update_post(
    post_id: int,
    post_data: PostUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Post:
    """Update post."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found",
        )
    
    # Check if post can be edited
    if post.status in [PostStatus.PUBLISHED, PostStatus.PUBLISHING]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot edit published or publishing post",
        )
    
    # Update content with duplicate check
    if post_data.content_text:
        is_duplicate, existing_id = await check_duplicate_content(
            db, post_data.content_text, exclude_post_id=post_id
        )
        if is_duplicate:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Duplicate content detected. Existing post ID: {existing_id}",
            )
        post.content_text = post_data.content_text
        post.content_hash = generate_content_hash(post_data.content_text)
    
    if post_data.media_type is not None:
        post.media_type = post_data.media_type
    if post_data.media_url is not None:
        post.media_url = post_data.media_url
    if post_data.scheduled_at is not None:
        post.scheduled_at = post_data.scheduled_at
    if post_data.status is not None:
        post.status = post_data.status
    
    await db.commit()
    await db.refresh(post)
    
    return post


@router.post("/{post_id}/schedule", response_model=PostResponse)
async def schedule_post(
    post_id: int,
    schedule_data: PostScheduleRequest,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Post:
    """Schedule a post for publication."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found",
        )
    
    if post.status not in [PostStatus.DRAFT, PostStatus.FAILED, PostStatus.CANCELLED]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot schedule post with status: {post.status.value}",
        )
    
    post.scheduled_at = schedule_data.scheduled_at
    post.status = PostStatus.SCHEDULED
    post.error_message = None
    post.retry_count = 0
    
    await db.commit()
    await db.refresh(post)
    
    return post


@router.post("/{post_id}/cancel", response_model=PostResponse)
async def cancel_post(
    post_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Post:
    """Cancel a scheduled post."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found",
        )
    
    if post.status not in [PostStatus.DRAFT, PostStatus.SCHEDULED]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot cancel post with status: {post.status.value}",
        )
    
    post.status = PostStatus.CANCELLED
    
    await db.commit()
    await db.refresh(post)
    
    return post


@router.delete("/{post_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_post(
    post_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN))],
) -> None:
    """Delete post (admin only)."""
    result = await db.execute(select(Post).where(Post.id == post_id))
    post = result.scalar_one_or_none()
    
    if not post:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Post not found",
        )
    
    await db.delete(post)
    await db.commit()
