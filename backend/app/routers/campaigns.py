"""Campaigns management router."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.config import get_settings
from app.database import get_db
from app.models.campaign import Campaign, CampaignStatus
from app.models.post import Post, PostStatus
from app.models.recurring_schedule import RecurringSchedule
from app.models.user import User, UserRole
from app.schemas.campaign import CampaignCreate, CampaignResponse, CampaignUpdate, CampaignStats
from app.utils.security import get_current_user, require_role

router = APIRouter(prefix="/campaigns", tags=["Campaigns"])
settings = get_settings()



async def _attach_campaign_stats(db: AsyncSession, campaigns: list[Campaign]) -> list[Campaign]:
    """Attach statistics to campaigns."""
    if not campaigns:
        return campaigns
        
    campaign_ids = [c.id for c in campaigns]
    
    # Query to count posts by status for these campaigns
    query = (
        select(Post.campaign_id, Post.status, func.count(Post.id))
        .where(Post.campaign_id.in_(campaign_ids))
        .group_by(Post.campaign_id, Post.status)
    )
    
    result = await db.execute(query)
    stats_data = result.all()
    
    # Process results
    stats_map = {c_id: {"total": 0, "published": 0, "failed": 0, "scheduled": 0} for c_id in campaign_ids}
    
    for c_id, status, count in stats_data:
        if c_id not in stats_map:
            continue
            
        stats_map[c_id]["total"] += count
        
        if status == PostStatus.PUBLISHED:
            stats_map[c_id]["published"] += count
        elif status == PostStatus.FAILED:
            stats_map[c_id]["failed"] += count
        elif status == PostStatus.SCHEDULED:
            stats_map[c_id]["scheduled"] += count
            
    # Attach to campaign objects
    for campaign in campaigns:
        c_stats = stats_map.get(campaign.id)
        if c_stats:
            campaign.stats = CampaignStats(
                total_posts=c_stats["total"],
                published_posts=c_stats["published"],
                failed_posts=c_stats["failed"],
                scheduled_posts=c_stats["scheduled"]
            )
        else:
            campaign.stats = CampaignStats()
        
    return campaigns


@router.post("/", response_model=CampaignResponse, status_code=status.HTTP_201_CREATED)
async def create_campaign(
    campaign_data: CampaignCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    current_user: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Campaign:
    """Create a new campaign."""
    campaign = Campaign(
        name=campaign_data.name,
        description=campaign_data.description,
        start_date=campaign_data.start_date,
        end_date=campaign_data.end_date,
        created_by=current_user.id,
    )
    
    db.add(campaign)
    await db.flush()  # Get campaign ID
    
    # Create recurring schedule if enabled and provided
    if settings.enable_recurring_campaigns and campaign_data.recurring_schedule:
        recurring = RecurringSchedule(
            campaign_id=campaign.id,
            recurrence_type=campaign_data.recurring_schedule.recurrence_type,
            cron_expression=campaign_data.recurring_schedule.cron_expression,
            post_template=campaign_data.recurring_schedule.post_template,
        )
        db.add(recurring)
    
    await db.commit()
    await db.refresh(campaign)
    
    return campaign


@router.get("/", response_model=list[CampaignResponse])
async def list_campaigns(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(get_current_user)],
    status_filter: CampaignStatus | None = None,
    limit: int = Query(default=50, le=100),
    offset: int = Query(default=0, ge=0),
) -> list[Campaign]:
    """List campaigns with optional filters."""
    query = select(Campaign).options(selectinload(Campaign.recurring_schedule))
    
    if status_filter:
        query = query.where(Campaign.status == status_filter)
    
    query = query.order_by(Campaign.created_at.desc()).offset(offset).limit(limit)
    
    result = await db.execute(query)
    campaigns = list(result.scalars().all())
    return await _attach_campaign_stats(db, campaigns)


@router.get("/{campaign_id}", response_model=CampaignResponse)
async def get_campaign(
    campaign_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(get_current_user)],
) -> Campaign:
    """Get campaign by ID."""
    result = await db.execute(
        select(Campaign)
        .options(selectinload(Campaign.recurring_schedule))
        .where(Campaign.id == campaign_id)
    )
    campaign = result.scalar_one_or_none()
    
    if not campaign:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found",
        )
    
    [campaign] = await _attach_campaign_stats(db, [campaign])
    return campaign


@router.put("/{campaign_id}", response_model=CampaignResponse)
async def update_campaign(
    campaign_id: int,
    campaign_data: CampaignUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Campaign:
    """Update campaign."""
    result = await db.execute(
        select(Campaign)
        .options(selectinload(Campaign.recurring_schedule))
        .where(Campaign.id == campaign_id)
    )
    campaign = result.scalar_one_or_none()
    
    if not campaign:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found",
        )
    
    if campaign_data.name is not None:
        campaign.name = campaign_data.name
    if campaign_data.description is not None:
        campaign.description = campaign_data.description
    if campaign_data.status is not None:
        campaign.status = campaign_data.status
    if campaign_data.start_date is not None:
        campaign.start_date = campaign_data.start_date
    if campaign_data.end_date is not None:
        campaign.end_date = campaign_data.end_date
    
    await db.commit()
    await db.refresh(campaign)
    
    return campaign


@router.post("/{campaign_id}/activate", response_model=CampaignResponse)
async def activate_campaign(
    campaign_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Campaign:
    """Activate a campaign."""
    result = await db.execute(select(Campaign).where(Campaign.id == campaign_id))
    campaign = result.scalar_one_or_none()
    
    if not campaign:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found",
        )
    
    if campaign.status not in [CampaignStatus.DRAFT, CampaignStatus.PAUSED]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot activate campaign with status: {campaign.status.value}",
        )
    
    campaign.status = CampaignStatus.ACTIVE
    
    await db.commit()
    await db.refresh(campaign)
    
    return campaign


@router.post("/{campaign_id}/pause", response_model=CampaignResponse)
async def pause_campaign(
    campaign_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Campaign:
    """Pause a campaign."""
    result = await db.execute(select(Campaign).where(Campaign.id == campaign_id))
    campaign = result.scalar_one_or_none()
    
    if not campaign:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found",
        )
    
    if campaign.status != CampaignStatus.ACTIVE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Cannot pause campaign with status: {campaign.status.value}",
        )
    
    campaign.status = CampaignStatus.PAUSED
    
    await db.commit()
    await db.refresh(campaign)
    
    return campaign


@router.delete("/{campaign_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_campaign(
    campaign_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN))],
) -> None:
    """Delete campaign (admin only)."""
    result = await db.execute(select(Campaign).where(Campaign.id == campaign_id))
    campaign = result.scalar_one_or_none()
    
    if not campaign:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Campaign not found",
        )
    
    await db.delete(campaign)
    await db.commit()
