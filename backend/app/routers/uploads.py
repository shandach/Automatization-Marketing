"""Upload router for handling file uploads (photos, videos, documents)."""

import os
import uuid
import logging
from pathlib import Path
from datetime import datetime

import aiofiles
from fastapi import APIRouter, UploadFile, File, HTTPException, Depends
from fastapi.responses import JSONResponse

from app.utils.security import get_current_user
from app.models.user import User

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/uploads", tags=["Uploads"])

# Upload configuration
UPLOAD_DIR = Path(__file__).parent.parent.parent / "uploads"
ALLOWED_PHOTO_EXTENSIONS = {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp"}
ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".webm", ".mov", ".avi", ".mkv"}
ALLOWED_DOCUMENT_EXTENSIONS = {".pdf", ".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx", ".txt", ".zip", ".rar"}

# Size limits (in bytes)
MAX_PHOTO_SIZE = 10 * 1024 * 1024  # 10 MB
MAX_VIDEO_SIZE = 50 * 1024 * 1024  # 50 MB
MAX_DOCUMENT_SIZE = 50 * 1024 * 1024  # 50 MB


def get_file_type(filename: str) -> str | None:
    """Determine file type based on extension."""
    ext = Path(filename).suffix.lower()
    if ext in ALLOWED_PHOTO_EXTENSIONS:
        return "photo"
    elif ext in ALLOWED_VIDEO_EXTENSIONS:
        return "video"
    elif ext in ALLOWED_DOCUMENT_EXTENSIONS:
        return "document"
    return None


def get_max_size(file_type: str) -> int:
    """Get maximum file size for file type."""
    if file_type == "photo":
        return MAX_PHOTO_SIZE
    elif file_type == "video":
        return MAX_VIDEO_SIZE
    elif file_type == "document":
        return MAX_DOCUMENT_SIZE
    return 0


def format_size(size_bytes: int) -> str:
    """Format bytes to human-readable string."""
    if size_bytes < 1024:
        return f"{size_bytes} B"
    elif size_bytes < 1024 * 1024:
        return f"{size_bytes / 1024:.1f} KB"
    else:
        return f"{size_bytes / (1024 * 1024):.1f} MB"


@router.post("/")
async def upload_file(
    file: UploadFile = File(...),
    _: User = Depends(get_current_user)
):
    """
    Upload a file (photo, video, or document).
    
    Returns:
        - file_path: Relative path to the uploaded file
        - file_type: Detected type (photo/video/document)
        - file_name: Original filename
        - file_size: Size in bytes
        - file_size_formatted: Human-readable size
    """
    # Validate file type
    file_type = get_file_type(file.filename)
    if not file_type:
        raise HTTPException(
            status_code=400,
            detail=f"Неподдерживаемый формат файла. Разрешены: фото ({', '.join(ALLOWED_PHOTO_EXTENSIONS)}), видео ({', '.join(ALLOWED_VIDEO_EXTENSIONS)}), документы ({', '.join(ALLOWED_DOCUMENT_EXTENSIONS)})"
        )
    
    # Read file content
    content = await file.read()
    file_size = len(content)
    
    # Validate file size
    max_size = get_max_size(file_type)
    if file_size > max_size:
        raise HTTPException(
            status_code=400,
            detail=f"Файл слишком большой ({format_size(file_size)}). Максимум для {file_type}: {format_size(max_size)}"
        )
    
    # Create upload directory if not exists
    type_dir = UPLOAD_DIR / file_type
    type_dir.mkdir(parents=True, exist_ok=True)
    
    # Generate unique filename
    ext = Path(file.filename).suffix.lower()
    unique_name = f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{uuid.uuid4().hex[:8]}{ext}"
    file_path = type_dir / unique_name
    
    # Save file
    try:
        async with aiofiles.open(file_path, "wb") as f:
            await f.write(content)
        
        logger.info(f"File uploaded: {file_path} ({format_size(file_size)})")
        
        # Return relative path from uploads directory
        relative_path = f"uploads/{file_type}/{unique_name}"
        
        return JSONResponse({
            "file_path": relative_path,
            "file_type": file_type,
            "file_name": file.filename,
            "file_size": file_size,
            "file_size_formatted": format_size(file_size)
        })
        
    except Exception as e:
        logger.error(f"Failed to save file: {e}")
        raise HTTPException(status_code=500, detail="Ошибка при сохранении файла")


@router.delete("/{file_type}/{filename}")
async def delete_file(
    file_type: str,
    filename: str,
    _: User = Depends(get_current_user)
):
    """Delete an uploaded file."""
    if file_type not in ("photo", "video", "document"):
        raise HTTPException(status_code=400, detail="Invalid file type")
    
    file_path = UPLOAD_DIR / file_type / filename
    
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="File not found")
    
    try:
        os.remove(file_path)
        logger.info(f"File deleted: {file_path}")
        return {"message": "File deleted"}
    except Exception as e:
        logger.error(f"Failed to delete file: {e}")
        raise HTTPException(status_code=500, detail="Ошибка при удалении файла")
