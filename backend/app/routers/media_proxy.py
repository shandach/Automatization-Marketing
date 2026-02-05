"""Media proxy router for CORS bypass."""

import logging
from urllib.parse import unquote

import httpx
from fastapi import APIRouter, Query, HTTPException
from fastapi.responses import StreamingResponse

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/media-proxy", tags=["Media Proxy"])

# Allowed content types for security
ALLOWED_CONTENT_TYPES = [
    "image/jpeg",
    "image/png",
    "image/gif",
    "image/webp",
    "image/svg+xml",
    "image/bmp",
    "video/mp4",
    "video/webm",
    "video/ogg",
    "video/quicktime",
    "video/x-msvideo",
]

@router.get("/")
async def proxy_media(url: str = Query(..., description="URL of the media to proxy")):
    """
    Proxy external media to bypass CORS restrictions.
    This endpoint fetches media from external URLs and streams it to the client.
    """
    decoded_url = unquote(url)
    
    if not decoded_url.startswith(("http://", "https://")):
        raise HTTPException(status_code=400, detail="Invalid URL: must start with http:// or https://")
    
    try:
        async with httpx.AsyncClient(follow_redirects=True, timeout=30.0) as client:
            # Make a streaming request
            async with client.stream("GET", decoded_url, headers={
                "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"
            }) as response:
                
                if response.status_code != 200:
                    raise HTTPException(
                        status_code=response.status_code,
                        detail=f"Failed to fetch media: {response.status_code}"
                    )
                
                content_type = response.headers.get("content-type", "").split(";")[0].strip()
                
                # Check if content type is allowed
                if not any(ct in content_type for ct in ALLOWED_CONTENT_TYPES):
                    # Try to guess from URL
                    lower_url = decoded_url.lower()
                    if any(ext in lower_url for ext in [".jpg", ".jpeg"]):
                        content_type = "image/jpeg"
                    elif ".png" in lower_url:
                        content_type = "image/png"
                    elif ".gif" in lower_url:
                        content_type = "image/gif"
                    elif ".webp" in lower_url:
                        content_type = "image/webp"
                    elif ".mp4" in lower_url:
                        content_type = "video/mp4"
                    elif ".webm" in lower_url:
                        content_type = "video/webm"
                    else:
                        content_type = "application/octet-stream"
                
                # Read full content for streaming
                content = await response.aread()
                
                async def generate():
                    yield content
                
                return StreamingResponse(
                    generate(),
                    media_type=content_type,
                    headers={
                        "Cache-Control": "public, max-age=3600",
                        "Access-Control-Allow-Origin": "*",
                    }
                )
                
    except httpx.TimeoutException:
        raise HTTPException(status_code=504, detail="Request timed out")
    except httpx.RequestError as e:
        logger.error(f"Failed to proxy media: {e}")
        raise HTTPException(status_code=502, detail=f"Failed to fetch media: {str(e)}")
