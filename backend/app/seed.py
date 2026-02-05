"""
Seed script to create initial data.
Run with: python -m app.seed
"""

import asyncio
import logging

from app.database import async_session_maker, init_db
from app.models.user import User, UserRole
from app.models.channel import Channel
from app.utils.security import get_password_hash

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)


async def seed_database():
    """Create initial seed data."""
    await init_db()
    
    async with async_session_maker() as db:
        # Check if admin exists
        from sqlalchemy import select
        result = await db.execute(select(User).where(User.username == "admin"))
        if result.scalar_one_or_none():
            logger.info("Database already seeded, skipping...")
            return
        
        # Create admin user
        admin = User(
            username="admin",
            email="admin@marketing.com",
            password_hash=get_password_hash("admin123"),
            full_name="System Administrator",
            role=UserRole.ADMIN,
            is_active=True,
        )
        db.add(admin)
        logger.info("Created admin user")
        
        # Create marketer user
        marketer = User(
            username="marketer",
            email="marketer@marketing.com",
            password_hash=get_password_hash("marketer123"),
            full_name="Marketing Manager",
            role=UserRole.MARKETER,
            is_active=True,
        )
        db.add(marketer)
        logger.info("Created marketer user")
        
        # Create viewer user
        viewer = User(
            username="viewer",
            email="viewer@marketing.com",
            password_hash=get_password_hash("viewer123"),
            full_name="Report Viewer",
            role=UserRole.VIEWER,
            is_active=True,
        )
        db.add(viewer)
        logger.info("Created viewer user")
        
        # Create test channel
        channel = Channel(
            telegram_id="-1002460844698",  # ID of test group https://t.me/+GbWJzv30e9BkNWQy
            name="Marketing Test Group",
            description="Test channel for marketing autoposting",
            invite_link="https://t.me/+GbWJzv30e9BkNWQy",
            is_active=True,
        )
        db.add(channel)
        logger.info("Created test channel")
        
        await db.commit()
        logger.info("Database seeded successfully!")


if __name__ == "__main__":
    asyncio.run(seed_database())
