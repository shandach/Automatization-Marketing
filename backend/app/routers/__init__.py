
from app.routers.auth import router as auth_router
from app.routers.users import router as users_router
from app.routers.channels import router as channels_router
from app.routers.posts import router as posts_router
from app.routers.campaigns import router as campaigns_router
from app.routers.audit import router as audit_router
from app.routers.analytics import router as analytics_router
from app.routers.media_proxy import router as media_proxy_router
from app.routers.uploads import router as uploads_router

__all__ = [
    "auth_router",
    "users_router",
    "channels_router",
    "posts_router",
    "campaigns_router",
    "audit_router",
    "analytics_router",
    "media_proxy_router",
    "uploads_router",
]


