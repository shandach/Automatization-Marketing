"""YouTube video downloader service using yt-dlp."""

import os
import logging
import hashlib
from pathlib import Path
from typing import Optional

import yt_dlp

logger = logging.getLogger(__name__)

# Download directory
DOWNLOAD_DIR = Path(__file__).parent.parent.parent / "uploads" / "youtube"


class YouTubeDownloader:
    """Service for downloading YouTube videos."""
    
    def __init__(self):
        self.download_dir = DOWNLOAD_DIR
        self.download_dir.mkdir(parents=True, exist_ok=True)
    
    def _get_video_id(self, url: str) -> Optional[str]:
        """Extract video ID from YouTube URL."""
        import re
        patterns = [
            r'(?:youtube\.com/watch\?v=|youtu\.be/)([a-zA-Z0-9_-]{11})',
            r'youtube\.com/embed/([a-zA-Z0-9_-]{11})',
            r'youtube\.com/v/([a-zA-Z0-9_-]{11})',
        ]
        for pattern in patterns:
            match = re.search(pattern, url)
            if match:
                return match.group(1)
        return None
    
    def _get_cached_path(self, video_id: str) -> Optional[Path]:
        """Check if video is already downloaded."""
        for ext in ['.mp4', '.webm', '.mkv']:
            path = self.download_dir / f"{video_id}{ext}"
            if path.exists():
                return path
        return None
    
    async def download(self, url: str, max_size_mb: int = 50) -> tuple[bool, str, Optional[str]]:
        """
        Download YouTube video.
        
        Args:
            url: YouTube video URL
            max_size_mb: Maximum file size in MB
        
        Returns:
            Tuple of (success, message_or_path, error_message)
        """
        video_id = self._get_video_id(url)
        if not video_id:
            return False, "", "Не удалось определить ID видео"
        
        # Check cache
        cached = self._get_cached_path(video_id)
        if cached:
            logger.info(f"Using cached video: {cached}")
            return True, str(cached), None
        
        # Configure yt-dlp
        output_template = str(self.download_dir / f"{video_id}.%(ext)s")
        
        ydl_opts = {
            'format': f'best[filesize<{max_size_mb}M]/bestvideo[filesize<{max_size_mb}M]+bestaudio/best',
            'outtmpl': output_template,
            'quiet': True,
            'no_warnings': True,
            'extract_flat': False,
            'merge_output_format': 'mp4',
            # Limit to 720p to keep file size reasonable
            'format_sort': ['res:720', 'ext:mp4:m4a'],
        }
        
        try:
            logger.info(f"Downloading YouTube video: {url}")
            
            with yt_dlp.YoutubeDL(ydl_opts) as ydl:
                info = ydl.extract_info(url, download=True)
                
                # Find downloaded file
                downloaded_path = self._get_cached_path(video_id)
                
                if downloaded_path:
                    file_size = downloaded_path.stat().st_size
                    size_mb = file_size / (1024 * 1024)
                    
                    if size_mb > max_size_mb:
                        # Remove oversized file
                        os.remove(downloaded_path)
                        return False, "", f"Видео слишком большое ({size_mb:.1f} МБ). Максимум: {max_size_mb} МБ"
                    
                    logger.info(f"Downloaded: {downloaded_path} ({size_mb:.1f} MB)")
                    return True, str(downloaded_path), None
                else:
                    return False, "", "Файл не найден после загрузки"
                    
        except yt_dlp.utils.DownloadError as e:
            error_msg = str(e)
            logger.error(f"YouTube download error: {error_msg}")
            return False, "", f"Ошибка загрузки: {error_msg[:100]}"
        except Exception as e:
            logger.error(f"Unexpected error downloading YouTube: {e}")
            return False, "", f"Неизвестная ошибка: {str(e)[:100]}"
    
    def get_thumbnail_url(self, url: str) -> Optional[str]:
        """Get YouTube video thumbnail URL."""
        video_id = self._get_video_id(url)
        if video_id:
            return f"https://img.youtube.com/vi/{video_id}/hqdefault.jpg"
        return None
    
    def is_youtube_url(self, url: str) -> bool:
        """Check if URL is a YouTube video."""
        return self._get_video_id(url) is not None


# Global instance
youtube_downloader = YouTubeDownloader()
