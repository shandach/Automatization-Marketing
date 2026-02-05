"""Telegram Bot service for publishing posts and sending alerts."""

import asyncio
import logging
from pathlib import Path
from typing import Optional

from aiogram import Bot
from aiogram.client.session.aiohttp import AiohttpSession
from aiogram.types import FSInputFile
from aiogram.exceptions import TelegramAPIError

from app.config import get_settings
from app.models.post import MediaType
from app.services.youtube_downloader import youtube_downloader

logger = logging.getLogger(__name__)
settings = get_settings()

# Base directory for uploads
UPLOADS_DIR = Path(__file__).parent.parent.parent / "uploads"


class TelegramBotService:
    """Service for interacting with Telegram Bot API."""
    
    _instance: Optional["TelegramBotService"] = None
    _bot: Optional[Bot] = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    @property
    def bot(self) -> Bot:
        """Get bot instance, creating if needed."""
        if self._bot is None:
            session = None
            if settings.telegram_proxy:
                session = AiohttpSession(proxy=settings.telegram_proxy)
            self._bot = Bot(token=settings.telegram_bot_token, session=session)
        return self._bot
    
    async def close(self):
        """Close bot session."""
        if self._bot:
            await self._bot.session.close()
            self._bot = None
    
    def _is_local_file(self, media_url: str) -> bool:
        """Check if media_url points to a local file."""
        if not media_url:
            return False
        return media_url.startswith("uploads/") or media_url.startswith("/")
    
    def _get_local_path(self, media_url: str) -> Path:
        """Get absolute path for local file."""
        if media_url.startswith("uploads/"):
            return UPLOADS_DIR.parent / media_url
        return Path(media_url)
    
    async def _prepare_media(self, media_url: str, media_type: MediaType) -> tuple[str | FSInputFile, Optional[str]]:
        """
        Prepare media for sending: handle URLs, local files, and YouTube.
        
        Returns:
            Tuple of (media_to_send, error_message)
        """
        # Handle YouTube URLs for videos
        if media_type == MediaType.VIDEO and youtube_downloader.is_youtube_url(media_url):
            logger.info(f"Downloading YouTube video: {media_url}")
            success, path_or_msg, error = await asyncio.to_thread(
                lambda: asyncio.run(youtube_downloader.download(media_url))
            )
            if success:
                return FSInputFile(path_or_msg), None
            else:
                return None, error
        
        # Handle local files
        if self._is_local_file(media_url):
            file_path = self._get_local_path(media_url)
            if not file_path.exists():
                return None, f"Файл не найден: {media_url}"
            return FSInputFile(file_path), None
        
        # Return URL as-is for remote files
        return media_url, None
    
    async def send_post(
        self,
        chat_id: str,
        content_text: str,
        media_type: MediaType = MediaType.NONE,
        media_url: str | None = None,
    ) -> tuple[bool, str | None]:
        """
        Send a post to a Telegram channel.
        
        Supports:
        - Text-only messages
        - Remote URLs (http/https)
        - Local files (uploads/... or absolute paths)
        - YouTube videos (auto-downloaded)
        
        Returns:
            Tuple of (success, error_message)
        """
        try:
            if media_type == MediaType.NONE or not media_url:
                # Text only
                await self.bot.send_message(
                    chat_id=chat_id,
                    text=content_text,
                    parse_mode="HTML",
                )
            else:
                # Prepare media (download YouTube, resolve local paths)
                media, error = await self._prepare_media(media_url, media_type)
                if error:
                    return False, error
                
                if media_type == MediaType.PHOTO:
                    await self.bot.send_photo(
                        chat_id=chat_id,
                        photo=media,
                        caption=content_text,
                        parse_mode="HTML",
                    )
                elif media_type == MediaType.VIDEO:
                    await self.bot.send_video(
                        chat_id=chat_id,
                        video=media,
                        caption=content_text,
                        parse_mode="HTML",
                    )
                elif media_type == MediaType.DOCUMENT:
                    await self.bot.send_document(
                        chat_id=chat_id,
                        document=media,
                        caption=content_text,
                        parse_mode="HTML",
                    )
                elif media_type == MediaType.ANIMATION:
                    await self.bot.send_animation(
                        chat_id=chat_id,
                        animation=media,
                        caption=content_text,
                        parse_mode="HTML",
                    )
            
            logger.info(f"Successfully sent post to {chat_id}")
            return True, None
            
        except TelegramAPIError as e:
            error_msg = f"Telegram API error: {e}"
            logger.error(error_msg)
            return False, error_msg
        except Exception as e:
            error_msg = f"Unexpected error: {e}"
            logger.error(error_msg)
            return False, error_msg
    
    async def send_alert(self, message: str) -> bool:
        """
        Send an alert to admin chat.
        
        Returns:
            True if sent successfully, False otherwise
        """
        if not settings.telegram_admin_chat_id:
            logger.warning("Admin chat ID not configured, skipping alert")
            return False
        
        try:
            await self.bot.send_message(
                chat_id=settings.telegram_admin_chat_id,
                text=f"🚨 <b>Alert</b>\n\n{message}",
                parse_mode="HTML",
            )
            logger.info("Alert sent to admin chat")
            return True
        except TelegramAPIError as e:
            logger.error(f"Failed to send alert: {e}")
            return False
    
    async def test_connection(self) -> tuple[bool, str]:
        """
        Test bot connection.
        
        Returns:
            Tuple of (success, bot_username or error_message)
        """
        try:
            bot_info = await self.bot.get_me()
            return True, bot_info.username
        except TelegramAPIError as e:
            return False, str(e)
        except Exception as e:
            return False, f"Connection error: {str(e)}"
    
    async def check_channel_admin(self, chat_id: str) -> tuple[bool, str]:
        """
        Silently check if bot is admin in channel with post permissions.
        
        Returns:
            Tuple of (is_valid, error_message)
        """
        try:
            member = await self.bot.get_chat_member(chat_id, (await self.bot.get_me()).id)
            
            if member.status not in ["administrator", "creator"]:
                return False, "Bot is not an administrator"
            
            # Check specific permissions if available in the object
            # Note: Creator has all permissions implicitly
            if member.status == "administrator":
                if not member.can_post_messages:
                    return False, "Bot does not have 'Post Messages' permission"
            
            return True, "Valid"
            
        except TelegramAPIError as e:
            return False, f"Telegram API error: {e}"
        except Exception as e:
            return False, f"Error: {e}"


# Global instance
telegram_bot_service = TelegramBotService()


async def get_telegram_bot() -> TelegramBotService:
    """Dependency for getting telegram bot service."""
    return telegram_bot_service
