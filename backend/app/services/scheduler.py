"""Scheduler service for managing post publications."""

import asyncio
import logging
from datetime import datetime, timedelta
from typing import Optional
from zoneinfo import ZoneInfo

from apscheduler.schedulers.asyncio import AsyncIOScheduler
from sqlalchemy import select, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import get_settings
from app.database import async_session_maker
from app.models.post import Post, PostStatus
from app.models.channel import Channel
from app.models.campaign import Campaign
from app.services.telegram_bot import telegram_bot_service

logger = logging.getLogger(__name__)
settings = get_settings()

TASHKENT_TZ = ZoneInfo("Asia/Tashkent")


class SchedulerService:
    """Service for scheduling and executing post publications."""
    
    _instance: Optional["SchedulerService"] = None
    _scheduler: Optional[AsyncIOScheduler] = None
    
    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance
    
    @property
    def scheduler(self) -> AsyncIOScheduler:
        """Get scheduler instance, creating if needed."""
        if self._scheduler is None:
            self._scheduler = AsyncIOScheduler()
        return self._scheduler
    
    def start(self):
        """Start the scheduler."""
        if not self.scheduler.running:
            # Add job to check scheduled posts every minute
            self.scheduler.add_job(
                self._process_scheduled_posts,
                "interval",
                minutes=1,
                id="process_scheduled_posts",
                replace_existing=True,
            )
            
            # Add job to check for stale posts every hour
            self.scheduler.add_job(
                self._check_stale_posts,
                "interval",
                hours=1,
                id="check_stale_posts",
                replace_existing=True,
            )
            
            self.scheduler.start()
            logger.info("Scheduler started")
    
    def stop(self):
        """Stop the scheduler."""
        if self._scheduler and self._scheduler.running:
            self._scheduler.shutdown()
            logger.info("Scheduler stopped")
    
    async def _process_scheduled_posts(self):
        """Process posts that are due for publication."""
        # logger.debug("Checking for scheduled posts...")
        
        async with async_session_maker() as db:
            try:
                # Use Tashkent time because frontend sends naive local time
                now = datetime.now(TASHKENT_TZ).replace(tzinfo=None)
                
                # Check for posts scheduled <= now
                result = await db.execute(
                    select(Post)
                    .where(
                        and_(
                            Post.status == PostStatus.SCHEDULED,
                            Post.scheduled_at <= now,
                        )
                    )
                    .limit(10)
                )
                posts = result.scalars().all()
                
                if posts:
                    logger.info(f"Found {len(posts)} posts to publish. Current Time (Tashkent Naive): {now}")

                for post in posts:
                    logger.info(f"Processing post {post.id} scheduled at {post.scheduled_at}")
                    await self._publish_post(db, post)
                
            except Exception as e:
                logger.error(f"Error processing scheduled posts: {e}")
    
    async def _publish_post(self, db: AsyncSession, post: Post):
        """Publish a single post."""
        try:
            logger.info(f"Starting publication for post {post.id}")
            
            # Mark as publishing immediately
            post.status = PostStatus.PUBLISHING
            await db.commit()
            
            # Get channel
            result = await db.execute(select(Channel).where(Channel.id == post.channel_id))
            channel = result.scalar_one_or_none()
            
            if not channel:
                post.status = PostStatus.FAILED
                post.error_message = "Channel not found"
                await db.commit()
                return
            
            if not channel.is_active:
                post.status = PostStatus.FAILED
                post.error_message = "Channel is inactive"
                await db.commit()
                return
            
            # Send to Telegram
            success, error = await telegram_bot_service.send_post(
                chat_id=channel.telegram_id,
                content_text=post.content_text,
                media_type=post.media_type,
                media_url=post.media_url,
            )
            
            if success:
                post.published_at = datetime.now(TASHKENT_TZ).replace(tzinfo=None)
                post.error_message = None
                logger.info(f"Post {post.id} published successfully")
                
                # Handle recurring posts - reschedule for next day if within range
                if post.is_recurring and post.recurring_end_date:
                    next_date = post.scheduled_at + timedelta(days=1)
                    if next_date <= post.recurring_end_date:
                        post.scheduled_at = next_date
                        post.status = PostStatus.SCHEDULED
                        post.retry_count = 0
                        logger.info(f"Recurring post {post.id} rescheduled for {next_date}")
                    else:
                        # Final publication, mark as completed
                        post.status = PostStatus.PUBLISHED
                        logger.info(f"Recurring post {post.id} completed (reached end date)")
                else:
                    post.status = PostStatus.PUBLISHED
            else:
                post.retry_count += 1
                logger.warning(f"Post {post.id} failed to publish. Error: {error}. Retry count: {post.retry_count}")
                
                if post.retry_count >= 3:
                    post.status = PostStatus.FAILED
                    post.error_message = error
                    # Send alert
                    await telegram_bot_service.send_alert(
                        f"Post {post.id} failed after 3 retries.\n"
                        f"Channel: {channel.name}\n"
                        f"Error: {error}"
                    )
                else:
                    # Reschedule for retry in 5 minutes
                    post.status = PostStatus.SCHEDULED
                    post.scheduled_at = datetime.now(TASHKENT_TZ).replace(tzinfo=None) + timedelta(minutes=5)
                    post.error_message = f"Retry {post.retry_count}/3: {error}"
                    logger.warning(f"Post {post.id} scheduled for retry {post.retry_count}")
            
            await db.commit()
            
            # Auto-delete campaign if this was the last post and campaign has ended
            if success and post.campaign_id:
                await self._check_and_delete_completed_campaign(db, post.campaign_id)
            
        except Exception as e:
            logger.error(f"Error publishing post {post.id}: {e}")
            post.status = PostStatus.FAILED
            post.error_message = str(e)
            await db.commit()
    
    async def _check_and_delete_completed_campaign(self, db: AsyncSession, campaign_id: int):
        """Check if campaign is completed and delete it if no more scheduled posts remain."""
        try:
            # Get the campaign
            result = await db.execute(select(Campaign).where(Campaign.id == campaign_id))
            campaign = result.scalar_one_or_none()
            
            if not campaign or not campaign.end_date:
                return
            
            # Check if campaign end date has passed
            now = datetime.now(TASHKENT_TZ).replace(tzinfo=None)
            if campaign.end_date > now:
                return  # Campaign hasn't ended yet
            
            # Check if there are any remaining scheduled posts
            posts_result = await db.execute(
                select(Post).where(
                    and_(
                        Post.campaign_id == campaign_id,
                        Post.status == PostStatus.SCHEDULED
                    )
                )
            )
            remaining_posts = posts_result.scalars().all()
            
            if len(remaining_posts) == 0:
                # No more scheduled posts, delete the campaign
                logger.info(f"Campaign {campaign_id} completed - deleting automatically")
                await db.delete(campaign)
                await db.commit()
                
                await telegram_bot_service.send_alert(
                    f"✅ Кампания '{campaign.name}' завершена и удалена автоматически."
                )
                
        except Exception as e:
            logger.error(f"Error checking/deleting campaign {campaign_id}: {e}")
    
    async def _check_stale_posts(self):
        """Check for stale scheduled posts and send alerts."""
        logger.debug("Checking for stale posts...")
        
        async with async_session_maker() as db:
            try:
                # Find posts scheduled more than 24 hours ago but not published
                cutoff = datetime.now(TASHKENT_TZ).replace(tzinfo=None) - timedelta(hours=24)
                result = await db.execute(
                    select(Post)
                    .where(
                        and_(
                            Post.status == PostStatus.SCHEDULED,
                            Post.scheduled_at < cutoff,
                        )
                    )
                )
                stale_posts = result.scalars().all()
                
                if stale_posts:
                    await telegram_bot_service.send_alert(
                        f"⚠️ Found {len(stale_posts)} stale posts scheduled more than 24 hours ago.\n"
                        f"Post IDs: {[p.id for p in stale_posts]}"
                    )
                    logger.warning(f"Found {len(stale_posts)} stale posts")
                    
            except Exception as e:
                logger.error(f"Error checking stale posts: {e}")


# Global instance
scheduler_service = SchedulerService()


def get_scheduler() -> SchedulerService:
    """Get scheduler service instance."""
    return scheduler_service
