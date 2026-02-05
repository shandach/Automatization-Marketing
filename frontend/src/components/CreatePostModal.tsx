import { useState, useEffect, useMemo, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Image, Video, Ban, FileText, Upload, CheckCircle, Loader, File, Trash2, Repeat } from 'lucide-react';
import { postsApi } from '../api';
import axios from 'axios';

interface Channel {
    id: number;
    name: string;
}

interface Campaign {
    id: number;
    start_date?: string | null;
    end_date?: string | null;
}

interface CreatePostModalProps {
    channels: Channel[];
    onClose: () => void;
    campaignId?: number;
    campaign?: Campaign | null;
}

interface UploadedFile {
    file_path: string;
    file_type: string;
    file_name: string;
    file_size: number;
    file_size_formatted: string;
    preview_url?: string;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

// Size limits
const MAX_PHOTO_SIZE = 10 * 1024 * 1024; // 10 MB
const MAX_VIDEO_SIZE = 50 * 1024 * 1024; // 50 MB
const MAX_DOCUMENT_SIZE = 50 * 1024 * 1024; // 50 MB

// Helper function to detect media type from URL
function detectMediaTypeFromUrl(url: string): 'photo' | 'video' | 'document' | 'unknown' {
    if (!url) return 'unknown';
    const lowerUrl = url.toLowerCase();

    const photoExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp', '.svg'];
    if (photoExtensions.some(ext => lowerUrl.includes(ext))) return 'photo';

    const videoExtensions = ['.mp4', '.webm', '.mov', '.avi', '.mkv', '.ogg'];
    if (videoExtensions.some(ext => lowerUrl.includes(ext))) return 'video';

    const videoHosts = ['youtube.com', 'youtu.be', 'vimeo.com', 'dailymotion.com', 'tiktok.com'];
    if (videoHosts.some(host => lowerUrl.includes(host))) return 'video';

    const docExtensions = ['.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.zip', '.rar'];
    if (docExtensions.some(ext => lowerUrl.includes(ext))) return 'document';

    return 'unknown';
}

// Extract YouTube video ID
function getYouTubeVideoId(url: string): string | null {
    const regExp = /^.*((youtu.be\/)|(v\/)|(\/u\/\w\/)|(embed\/)|(watch\?))\??v?=?([^#&?]*).*/;
    const match = url.match(regExp);
    return (match && match[7].length === 11) ? match[7] : null;
}

function formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

type MediaTab = 'none' | 'photo' | 'video' | 'document';

export default function CreatePostModal({ channels, onClose, campaignId, campaign }: CreatePostModalProps) {
    const queryClient = useQueryClient();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [content, setContent] = useState('');
    const [channelId, setChannelId] = useState<number>(channels.length > 0 ? channels[0].id : 0);
    const [scheduledAt, setScheduledAt] = useState('');
    const [mediaTab, setMediaTab] = useState<MediaTab>('none');
    const [mediaUrl, setMediaUrl] = useState('');
    const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
    const [isUploading, setIsUploading] = useState(false);
    const [uploadError, setUploadError] = useState<string | null>(null);
    const [previewStatus, setPreviewStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
    const [isRecurring, setIsRecurring] = useState(false);

    // Get accept attribute for file input based on current tab
    const fileAccept = useMemo(() => {
        switch (mediaTab) {
            case 'photo': return 'image/*';
            case 'video': return 'video/*';
            case 'document': return '.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.zip,.rar';
            default: return '*/*';
        }
    }, [mediaTab]);

    // Get max size for current tab
    const maxFileSize = useMemo(() => {
        switch (mediaTab) {
            case 'photo': return MAX_PHOTO_SIZE;
            case 'video': return MAX_VIDEO_SIZE;
            case 'document': return MAX_DOCUMENT_SIZE;
            default: return MAX_VIDEO_SIZE;
        }
    }, [mediaTab]);

    // Auto-detect type from URL and switch tab
    useEffect(() => {
        if (mediaUrl.trim() && !uploadedFile) {
            const detected = detectMediaTypeFromUrl(mediaUrl);
            if (detected !== 'unknown' && mediaTab === 'none') {
                setMediaTab(detected);
            }
            setPreviewStatus('loading');
        } else if (!mediaUrl.trim() && !uploadedFile) {
            setPreviewStatus('idle');
        }
    }, [mediaUrl]);

    // Proxy URL for preview
    const proxyUrl = useMemo(() => {
        if (!mediaUrl.trim() || uploadedFile) return '';
        const videoHosts = ['youtube.com', 'youtu.be', 'vimeo.com', 'dailymotion.com', 'tiktok.com'];
        if (videoHosts.some(host => mediaUrl.toLowerCase().includes(host))) return '';
        return `${API_BASE_URL}/api/media-proxy?url=${encodeURIComponent(mediaUrl)}`;
    }, [mediaUrl, uploadedFile]);

    // YouTube thumbnail
    const youtubeThumbnail = useMemo(() => {
        if (!mediaUrl.trim()) return null;
        const videoId = getYouTubeVideoId(mediaUrl);
        if (videoId) return `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`;
        return null;
    }, [mediaUrl]);

    const createMutation = useMutation({
        mutationFn: (data: { content_text: string; channel_id: number; scheduled_at?: string; media_type?: string; media_url?: string; campaign_id?: number; is_recurring?: boolean }) =>
            postsApi.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] });
            queryClient.invalidateQueries({ queryKey: ['campaign', campaignId] });
            onClose();
        },
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        // Determine final media URL (uploaded file path or URL)
        const finalMediaUrl = uploadedFile ? uploadedFile.file_path : (mediaUrl || undefined);
        const finalMediaType = mediaTab === 'none' ? 'none' : mediaTab;

        createMutation.mutate({
            content_text: content,
            channel_id: channelId,
            scheduled_at: scheduledAt || undefined,
            media_type: finalMediaType,
            media_url: finalMediaUrl,
            campaign_id: campaignId,
            is_recurring: isRecurring,
        });
    };

    const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate size
        if (file.size > maxFileSize) {
            setUploadError(`Файл слишком большой (${formatFileSize(file.size)}). Максимум: ${formatFileSize(maxFileSize)}`);
            return;
        }

        setIsUploading(true);
        setUploadError(null);

        try {
            const formData = new FormData();
            formData.append('file', file);

            const token = localStorage.getItem('token');
            const response = await axios.post(`${API_BASE_URL}/api/uploads/`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                    'Authorization': `Bearer ${token}`,
                },
            });

            const data = response.data;

            // Create blob URL for preview
            const previewUrl = URL.createObjectURL(file);

            setUploadedFile({
                ...data,
                preview_url: previewUrl,
            });

            // Auto-switch tab based on detected type
            if (data.file_type && mediaTab === 'none') {
                setMediaTab(data.file_type as MediaTab);
            }

            // Clear URL field since we're using uploaded file
            setMediaUrl('');
            setPreviewStatus('success');

        } catch (err: any) {
            const errorMsg = err.response?.data?.detail || 'Ошибка при загрузке файла';
            setUploadError(errorMsg);
        } finally {
            setIsUploading(false);
        }
    };

    const handleRemoveFile = () => {
        if (uploadedFile?.preview_url) {
            URL.revokeObjectURL(uploadedFile.preview_url);
        }
        setUploadedFile(null);
        setPreviewStatus('idle');
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleTabChange = (tab: MediaTab) => {
        setMediaTab(tab);
        if (tab === 'none') {
            setMediaUrl('');
            handleRemoveFile();
        }
    };

    const handleMediaLoad = () => setPreviewStatus('success');
    const handleMediaError = () => setPreviewStatus('error');

    // Check if tab should be disabled (if file/URL indicates different type)
    const isTabDisabled = (tab: MediaTab): boolean => {
        if (tab === 'none') return false;
        if (uploadedFile) {
            return uploadedFile.file_type !== tab;
        }
        if (mediaUrl.trim()) {
            const detected = detectMediaTypeFromUrl(mediaUrl);
            if (detected !== 'unknown') return detected !== tab;
        }
        return false;
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal modal-lg" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>Новый пост {campaignId ? '(в кампанию)' : ''}</h2>
                    <button className="icon-btn" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>

                {channels.length === 0 ? (
                    <div className="p-8 text-center">
                        <div className="mb-4 text-warning">
                            <Ban size={48} className="mx-auto" />
                        </div>
                        <h3>Нет доступных каналов</h3>
                        <p className="text-muted mb-6">
                            Для создания поста необходимо добавить хотя бы один Telegram канал.
                        </p>
                        <button className="btn btn-primary" onClick={() => window.location.href = '/channels'}>
                            Перейти к каналам
                        </button>
                    </div>
                ) : (
                    <form onSubmit={handleSubmit} style={{ padding: '0px !important' }}>
                        <div className="form-group">
                            <label className="form-label">Канал</label>
                            <select
                                className="form-input"
                                value={channelId}
                                onChange={(e) => setChannelId(Number(e.target.value))}
                                required
                            >
                                {channels.map((ch) => (
                                    <option key={ch.id} value={ch.id}>{ch.name}</option>
                                ))}
                            </select>
                        </div>

                        {/* Media Type Tabs */}
                        <div className="form-group">
                            <label className="form-label">Медиа</label>
                            <div className="media-type-selector">
                                <div
                                    className={`media-type-option ${mediaTab === 'none' ? 'active' : ''}`}
                                    onClick={() => handleTabChange('none')}
                                >
                                    <Ban size={16} />
                                </div>
                                <div
                                    className={`media-type-option ${mediaTab === 'photo' ? 'active' : ''} ${isTabDisabled('photo') ? 'disabled' : ''}`}
                                    onClick={() => !isTabDisabled('photo') && handleTabChange('photo')}
                                >
                                    <Image size={16} />
                                </div>
                                <div
                                    className={`media-type-option ${mediaTab === 'video' ? 'active' : ''} ${isTabDisabled('video') ? 'disabled' : ''}`}
                                    onClick={() => !isTabDisabled('video') && handleTabChange('video')}
                                >
                                    <Video size={16} />
                                </div>
                                <div
                                    className={`media-type-option ${mediaTab === 'document' ? 'active' : ''} ${isTabDisabled('document') ? 'disabled' : ''}`}
                                    onClick={() => !isTabDisabled('document') && handleTabChange('document')}
                                >
                                    <FileText size={16} />
                                </div>
                            </div>
                        </div>

                        {/* Hybrid Input 80/20 */}
                        {mediaTab !== 'none' && (
                            <div className="form-group">
                                <label className="form-label">
                                    {mediaTab === 'photo' ? 'Изображение' : mediaTab === 'video' ? 'Видео' : 'Документ'}
                                </label>

                                <div className="hybrid-media-input">
                                    <input
                                        type="url"
                                        className="form-input url-input"
                                        value={mediaUrl}
                                        onChange={(e) => { setMediaUrl(e.target.value); setUploadedFile(null); }}
                                        placeholder={uploadedFile ? 'Файл загружен' : `Вставьте ссылку или загрузите файл`}
                                        disabled={!!uploadedFile}
                                    />
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept={fileAccept}
                                        onChange={handleFileSelect}
                                        style={{ display: 'none' }}
                                    />
                                    <button
                                        type="button"
                                        className="upload-btn"
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploading}
                                        title="Загрузить с компьютера"
                                    >
                                        {isUploading ? <Loader size={18} className="spin" /> : <Upload size={18} />}
                                    </button>
                                </div>

                                {/* Upload Error */}
                                {uploadError && (
                                    <div className="upload-error">{uploadError}</div>
                                )}

                                {/* Status */}
                                {(mediaUrl || uploadedFile) && !uploadError && (
                                    <div className="preview-status">
                                        {previewStatus === 'loading' && !uploadedFile && (
                                            <span className="status-loading"><Loader size={14} className="spin" /> Загрузка предосмотра...</span>
                                        )}
                                        {previewStatus === 'success' && (
                                            <span className="status-success"><CheckCircle size={14} /> {uploadedFile ? 'Файл загружен' : 'Предосмотр загружен'}</span>
                                        )}
                                    </div>
                                )}

                                {/* Preview Area */}
                                {(mediaUrl || uploadedFile) && (
                                    <div className="media-preview">
                                        {/* Uploaded File Preview */}
                                        {uploadedFile && (
                                            <div className="uploaded-file-preview">
                                                {uploadedFile.file_type === 'photo' && uploadedFile.preview_url && (
                                                    <img src={uploadedFile.preview_url} alt="Preview" onLoad={handleMediaLoad} />
                                                )}
                                                {uploadedFile.file_type === 'video' && uploadedFile.preview_url && (
                                                    <video src={uploadedFile.preview_url} controls onLoadedMetadata={handleMediaLoad} />
                                                )}
                                                {uploadedFile.file_type === 'document' && (
                                                    <div className="document-preview">
                                                        <File size={48} />
                                                        <div className="document-info">
                                                            <span className="document-name">{uploadedFile.file_name}</span>
                                                            <span className="document-size">{uploadedFile.file_size_formatted}</span>
                                                        </div>
                                                    </div>
                                                )}
                                                <button type="button" className="remove-file-btn" onClick={handleRemoveFile}>
                                                    <Trash2 size={16} /> Удалить
                                                </button>
                                            </div>
                                        )}

                                        {/* YouTube Preview */}
                                        {!uploadedFile && youtubeThumbnail && (
                                            <div className="youtube-preview">
                                                <img src={youtubeThumbnail} alt="YouTube Preview" onLoad={handleMediaLoad} />
                                                <div className="youtube-play-overlay">
                                                    <div className="play-button">▶</div>
                                                </div>
                                            </div>
                                        )}

                                        {/* Direct URL Preview - Photo */}
                                        {!uploadedFile && !youtubeThumbnail && mediaUrl && mediaTab === 'photo' && (
                                            <img
                                                src={proxyUrl || mediaUrl}
                                                alt="Preview"
                                                onLoad={handleMediaLoad}
                                                onError={handleMediaError}
                                                style={{ display: previewStatus === 'error' ? 'none' : 'block' }}
                                            />
                                        )}

                                        {/* Direct URL Preview - Video */}
                                        {!uploadedFile && !youtubeThumbnail && mediaUrl && mediaTab === 'video' && (
                                            <video
                                                src={proxyUrl || mediaUrl}
                                                controls
                                                preload="metadata"
                                                onLoadedMetadata={handleMediaLoad}
                                                onError={handleMediaError}
                                            />
                                        )}

                                        {/* Error/Loading Placeholder */}
                                        {!uploadedFile && mediaUrl && previewStatus === 'loading' && (
                                            <div className="preview-placeholder">
                                                <Loader size={24} className="spin" />
                                                <span>Загрузка...</span>
                                            </div>
                                        )}
                                        {!uploadedFile && mediaUrl && previewStatus === 'error' && (
                                            <div className="preview-placeholder">
                                                <Image size={24} />
                                                <span>Не удалось загрузить предпросмотр</span>
                                                <small>Ссылка будет использована при публикации</small>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="form-group">
                            <label className="form-label">Текст поста</label>
                            <textarea
                                className="form-input"
                                rows={5}
                                value={content}
                                onChange={(e) => setContent(e.target.value)}
                                placeholder="Введите текст поста..."
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label className="form-label">
                                Дата публикации (опционально)
                                {campaign?.start_date && campaign?.end_date && (
                                    <span className="text-xs text-muted" style={{ marginLeft: '0.5rem' }}>
                                        ({new Date(campaign.start_date).toLocaleDateString('ru-RU')} - {new Date(campaign.end_date).toLocaleDateString('ru-RU')})
                                    </span>
                                )}
                            </label>
                            <input
                                type="datetime-local"
                                className="form-input"
                                value={scheduledAt}
                                onChange={(e) => setScheduledAt(e.target.value)}
                                min={campaign?.start_date ? new Date(campaign.start_date).toISOString().slice(0, 16) : undefined}
                                max={campaign?.end_date ? new Date(campaign.end_date).toISOString().slice(0, 16) : undefined}
                            />
                            {campaign?.start_date && campaign?.end_date ? (
                                <p className="text-xs text-muted mt-1">Дата должна быть в пределах кампании</p>
                            ) : (
                                <p className="text-xs text-muted mt-1">Оставьте пустым для черновика</p>
                            )}
                        </div>

                        <div className="modal-actions">
                            {campaignId && scheduledAt && (
                                <button
                                    type="button"
                                    className={`btn flex items-center gap-2 ${isRecurring ? 'bg-red-600 text-white border-red-600 hover:bg-red-700' : 'btn-secondary'}`}
                                    onClick={() => setIsRecurring(!isRecurring)}
                                    title="Повторять каждый день до конца кампании"
                                    style={{ marginRight: 'auto' }}
                                >
                                    <Repeat size={18} />
                                    <span>Ежедневно</span>
                                </button>
                            )}
                            <button type="button" className="btn btn-secondary" onClick={onClose}>
                                Отмена
                            </button>
                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={createMutation.isPending || isUploading}
                            >
                                {createMutation.isPending ? 'Создание...' : 'Создать'}
                            </button>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
}
