"""Channels management router."""

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from app.database import get_db
from app.models.channel import Channel
from app.models.user import User, UserRole
from app.schemas.channel import ChannelCreate, ChannelResponse, ChannelUpdate
from app.utils.security import get_current_user, require_role
from app.services.telegram_bot import telegram_bot_service

router = APIRouter(prefix="/channels", tags=["Channels"])


class ChannelVerifyRequest(BaseModel):
    telegram_id: str


class ChannelVerifyResponse(BaseModel):
    success: bool
    title: str | None = None
    type: str | None = None  # channel, supergroup, group
    members_count: int | None = None
    description: str | None = None
    invite_link: str | None = None
    photo_url: str | None = None
    error: str | None = None


@router.post("/verify", response_model=ChannelVerifyResponse)
async def verify_channel(
    data: ChannelVerifyRequest,
    _: Annotated[User, Depends(get_current_user)],
) -> ChannelVerifyResponse:
    """Verify a Telegram channel/group by its ID and return info."""
    try:
        # Check admin permissions silently
        is_admin, error_or_valid = await telegram_bot_service.check_channel_admin(data.telegram_id)
        
        if not is_admin:
            return ChannelVerifyResponse(
                success=False,
                error=error_or_valid
            )

        chat = await telegram_bot_service.bot.get_chat(chat_id=data.telegram_id)
        
        # Get member count if available
        members_count = None
        try:
            members_count = await telegram_bot_service.bot.get_chat_member_count(chat_id=data.telegram_id)
        except Exception:
            pass  # Some chats don't support member count
        
        # Get photo URL if available
        photo_url = None
        if chat.photo:
            try:
                file = await telegram_bot_service.bot.get_file(chat.photo.small_file_id)
                photo_url = f"https://api.telegram.org/file/bot{telegram_bot_service.bot.token}/{file.file_path}"
            except Exception:
                pass
        
        return ChannelVerifyResponse(
            success=True,
            title=chat.title or chat.first_name,
            type=chat.type,
            members_count=members_count,
            description=chat.description,
            invite_link=chat.invite_link,
            photo_url=photo_url,
        )
    except Exception as e:
        error_msg = str(e)
        if "chat not found" in error_msg.lower():
            error_msg = "Канал/группа не найден. Убедитесь, что бот добавлен как администратор."
        elif "bot was kicked" in error_msg.lower():
            error_msg = "Бот был удалён из этого канала/группы."
        elif "not enough rights" in error_msg.lower():
            error_msg = "У бота недостаточно прав для доступа к этому каналу."
        
        return ChannelVerifyResponse(
            success=False,
            error=error_msg,
        )


@router.post("/", response_model=ChannelResponse, status_code=status.HTTP_201_CREATED)
async def create_channel(
    channel_data: ChannelCreate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Channel:
    """Create a new channel."""
    # Check if telegram_id exists
    result = await db.execute(
        select(Channel).where(Channel.telegram_id == channel_data.telegram_id)
    )
    if result.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Channel with this Telegram ID already exists",
        )
    
    channel = Channel(**channel_data.model_dump())
    db.add(channel)
    await db.commit()
    await db.refresh(channel)
    
    return channel


@router.get("/", response_model=list[ChannelResponse])
async def list_channels(
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(get_current_user)],
) -> list[Channel]:
    """List all channels."""
    result = await db.execute(select(Channel).order_by(Channel.created_at.desc()))
    return list(result.scalars().all())


@router.get("/{channel_id}", response_model=ChannelResponse)
async def get_channel(
    channel_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(get_current_user)],
) -> Channel:
    """Get channel by ID."""
    result = await db.execute(select(Channel).where(Channel.id == channel_id))
    channel = result.scalar_one_or_none()
    
    if not channel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Channel not found",
        )
    
    return channel


@router.put("/{channel_id}", response_model=ChannelResponse)
async def update_channel(
    channel_id: int,
    channel_data: ChannelUpdate,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN, UserRole.MARKETER))],
) -> Channel:
    """Update channel."""
    result = await db.execute(select(Channel).where(Channel.id == channel_id))
    channel = result.scalar_one_or_none()
    
    if not channel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Channel not found",
        )
    
    if channel_data.name is not None:
        channel.name = channel_data.name
    if channel_data.description is not None:
        channel.description = channel_data.description
    if channel_data.invite_link is not None:
        channel.invite_link = channel_data.invite_link
    if channel_data.is_active is not None:
        channel.is_active = channel_data.is_active
    
    await db.commit()
    await db.refresh(channel)
    
    return channel


@router.delete("/{channel_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_channel(
    channel_id: int,
    db: Annotated[AsyncSession, Depends(get_db)],
    _: Annotated[User, Depends(require_role(UserRole.ADMIN))],
) -> None:
    """Delete channel (admin only)."""
    result = await db.execute(select(Channel).where(Channel.id == channel_id))
    channel = result.scalar_one_or_none()
    
    if not channel:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Channel not found",
        )
    
    await db.delete(channel)
    await db.commit()
