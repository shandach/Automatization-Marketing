"""
Marketing Autoposting System - FastAPI Application.

Main entry point for the backend API.
"""

import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import init_db, close_db
from app.routers import (
    auth_router,
    users_router,
    channels_router,
    posts_router,
    campaigns_router,
    audit_router,
    analytics_router,
    media_proxy_router,
    uploads_router,
)
from app.services.scheduler import scheduler_service
from app.services.telegram_bot import telegram_bot_service
from app.services.monitoring import monitoring_service

# Configure logging
logging.basicConfig(
    level=logging.DEBUG if get_settings().debug else logging.INFO,
    format="%(asctime)s - %(name)s - %(levelname)s - %(message)s",
)
logger = logging.getLogger(__name__)

settings = get_settings()

# Ensure uploads directory exists
UPLOADS_DIR = Path(__file__).parent.parent / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    # Startup
    logger.info("Starting Marketing Autoposting System...")
    
    # Initialize database
    await init_db()
    logger.info("Database initialized")
    
    # Test Telegram bot connection
    bot_ok, bot_info = await telegram_bot_service.test_connection()
    if bot_ok:
        logger.info(f"Telegram bot connected: @{bot_info}")
    else:
        logger.warning(f"Telegram bot connection failed: {bot_info}")
    
    # Start scheduler
    scheduler_service.start()
    logger.info("Scheduler started")
    
    yield
    
    # Shutdown
    logger.info("Shutting down...")
    
    scheduler_service.stop()
    await telegram_bot_service.close()
    await close_db()
    
    logger.info("Shutdown complete")


# Create FastAPI app
app = FastAPI(
    title=settings.app_name,
    description="Corporate autoposting platform for marketing department",
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],  # Frontend URLs
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Mount static files for uploads
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")

# Include routers
app.include_router(auth_router, prefix="/api")
app.include_router(users_router, prefix="/api")
app.include_router(channels_router, prefix="/api")
app.include_router(posts_router, prefix="/api")
app.include_router(campaigns_router, prefix="/api")
app.include_router(audit_router, prefix="/api")
app.include_router(analytics_router, prefix="/api")
app.include_router(media_proxy_router, prefix="/api")
app.include_router(uploads_router, prefix="/api")


@app.get("/api/health")
async def health_check():
    """Health check endpoint."""
    health = await monitoring_service.check_system_health()
    return health


@app.get("/api/stats")
async def get_statistics():
    """Get system statistics."""
    stats = await monitoring_service.get_statistics()
    return stats


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "name": settings.app_name,
        "version": "1.0.0",
        "docs": "/api/docs",
    }
