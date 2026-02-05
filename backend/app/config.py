"""
Configuration settings for Marketing Autoposting System.
Loads environment variables using Pydantic Settings.
"""

from functools import lru_cache
from pydantic_settings import BaseSettings
from pydantic import Field


class Settings(BaseSettings):
    """Application settings loaded from environment variables."""
    
    # Database
    database_url: str = Field(
        default="postgresql+asyncpg://postgres:postgres@localhost:5432/marketing_db",
        alias="DATABASE_URL"
    )
    
    # Telegram Bot
    telegram_bot_token: str = Field(alias="TELEGRAM_BOT_TOKEN")
    telegram_admin_chat_id: str | None = Field(default=None, alias="TELEGRAM_ADMIN_CHAT_ID")
    telegram_proxy: str | None = Field(default=None, alias="TELEGRAM_PROXY")
    
    # JWT Authentication
    jwt_secret_key: str = Field(alias="JWT_SECRET_KEY")
    jwt_algorithm: str = Field(default="HS256", alias="JWT_ALGORITHM")
    jwt_access_token_expire_minutes: int = Field(default=30, alias="JWT_ACCESS_TOKEN_EXPIRE_MINUTES")
    
    # Application
    app_name: str = Field(default="Marketing Autoposting System", alias="APP_NAME")
    debug: bool = Field(default=False, alias="DEBUG")
    
    # Feature Flags
    enable_recurring_campaigns: bool = Field(default=True, alias="ENABLE_RECURRING_CAMPAIGNS")
    
    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"
        extra = "ignore"


@lru_cache
def get_settings() -> Settings:
    """Get cached settings instance."""
    return Settings()
