import { useState, useEffect, useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Calendar, Send, Clock, FileText, Image, Video, File, CheckCircle2, AlertCircle, Trash2, StopCircle, Save, Upload, Play } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { postsApi, api } from '../api';

interface Post {
    id: number;
    content_text: string;
    media_type: string;
    media_url: string | null;
    status: string;
    scheduled_at: string | null;
    published_at: string | null;
    channel_id: number;
    campaign_id?: number | null;
    channel?: { name: string };
    created_at: string;
    is_recurring?: boolean;
    recurring_end_date?: string | null;
}

interface PostDetailModalProps {
    post: Post | null;
    onClose: () => void;
}

export default function PostDetailModal({ post, onClose }: PostDetailModalProps) {
    const queryClient = useQueryClient();
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Editable state
    const [editedText, setEditedText] = useState('');
    const [editedMediaUrl, setEditedMediaUrl] = useState<string | null>(null);
    const [editedMediaType, setEditedMediaType] = useState('none');
    const [isUploading, setIsUploading] = useState(false);

    // Track if any changes made
    const [hasChanges, setHasChanges] = useState(false);

    // Initialize state when post changes
    useEffect(() => {
        if (post) {
            setEditedText(post.content_text);
            setEditedMediaUrl(post.media_url);
            setEditedMediaType(post.media_type);
            setHasChanges(false);
        }
    }, [post]);

    // Update mutation
    const updateMutation = useMutation({
        mutationFn: (data: { content_text?: string; media_type?: string; media_url?: string }) =>
            postsApi.update(post!.id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] });
            setHasChanges(false);
            onClose(); // Close to refresh
        },
    });

    // Pause mutation - sets post to draft status
    const pauseMutation = useMutation({
        mutationFn: () => postsApi.update(post!.id, { status: 'draft' }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] });
            onClose(); // Close to refresh
        },
    });

    // Resume mutation - sets post back to scheduled status
    const resumeMutation = useMutation({
        mutationFn: () => postsApi.update(post!.id, { status: 'scheduled' }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] });
            onClose(); // Close to refresh
        },
    });

    // Delete mutation
    const deleteMutation = useMutation({
        mutationFn: () => postsApi.delete(post!.id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['posts'] });
            onClose();
        },
    });

    if (!post) return null;

    // Check if editable (only draft or scheduled posts can be edited)
    const isEditable = ['draft', 'scheduled'].includes(post.status);

    // Handle text change
    const handleTextChange = (value: string) => {
        setEditedText(value);
        if (value !== post.content_text) {
            setHasChanges(true);
        } else if (editedMediaUrl === post.media_url && editedMediaType === post.media_type) {
            setHasChanges(false);
        }
    };

    // Handle file upload
    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        setIsUploading(true);

        const formData = new FormData();
        formData.append('file', file);

        try {
            const response = await api.post('/upload', formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });

            const mediaUrl = response.data.url;
            let mediaType = 'document';

            if (file.type.startsWith('image/')) {
                mediaType = 'photo';
            } else if (file.type.startsWith('video/')) {
                mediaType = 'video';
            }

            setEditedMediaUrl(mediaUrl);
            setEditedMediaType(mediaType);
            setHasChanges(true);
        } catch (error) {
            console.error('Upload failed:', error);
        } finally {
            setIsUploading(false);
        }
    };

    // Remove media
    const handleRemoveMedia = () => {
        setEditedMediaUrl(null);
        setEditedMediaType('none');
        setHasChanges(true);
    };

    // Save changes
    const handleSave = () => {
        updateMutation.mutate({
            content_text: editedText,
            media_type: editedMediaType,
            media_url: editedMediaUrl ?? undefined,
        });
    };

    // Pause post
    const handlePause = () => {
        if (confirm('Вы уверены, что хотите поставить этот пост на паузу?')) {
            pauseMutation.mutate();
        }
    };

    // Delete post
    const handleDelete = () => {
        if (confirm('Вы уверены, что хотите удалить этот пост? Это действие нельзя отменить.')) {
            deleteMutation.mutate();
        }
    };

    const getStatusBadge = (status: string) => {
        const badges: Record<string, { class: string; label: string }> = {
            draft: { class: 'info', label: 'Черновик' },
            scheduled: { class: 'warning', label: 'Запланировано' },
            publishing: { class: 'info', label: 'Публикуется' },
            published: { class: 'success', label: 'Опубликовано' },
            failed: { class: 'error', label: 'Ошибка' },
            cancelled: { class: 'error', label: 'Отменено' },
        };
        const badge = badges[status] || { class: 'info', label: status };
        return (
            <span className={`badge badge-${badge.class}`}>
                {badge.label}
            </span>
        );
    };

    const getMediaIcon = (type: string) => {
        switch (type) {
            case 'photo': return <Image size={18} />;
            case 'video': return <Video size={18} />;
            case 'document': return <File size={18} />;
            default: return <FileText size={18} />;
        }
    };

    return (
        <div
            className="modal-overlay"
            onClick={onClose}
            style={{
                position: 'fixed',
                inset: 0,
                background: 'rgba(0, 0, 0, 0.7)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                zIndex: 1000,
                backdropFilter: 'blur(4px)'
            }}
        >
            <div
                className="modal-content"
                onClick={(e) => e.stopPropagation()}
                style={{
                    width: '100%',
                    maxWidth: '600px',
                    maxHeight: '85vh',
                    overflow: 'hidden',
                    display: 'flex',
                    flexDirection: 'column',
                    padding: 0,
                    background: 'var(--color-bg-secondary)',
                    border: '1px solid var(--color-border)',
                    borderRadius: '16px',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)'
                }}
            >
                {/* Header */}
                <div className="modal-header" style={{
                    padding: '1.5rem',
                    borderBottom: '1px solid var(--color-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                }}>
                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                        {getStatusBadge(post.status)}
                        {post.is_recurring && (
                            <span className="badge" style={{ backgroundColor: '#dc2626', color: 'white' }}>
                                #ежедневно
                            </span>
                        )}
                        <span className="text-muted" style={{ fontSize: '0.875rem' }}>ID: {post.id}</span>
                    </div>
                    <button
                        onClick={onClose}
                        style={{
                            background: 'transparent',
                            border: 'none',
                            color: 'var(--color-text-secondary)',
                            cursor: 'pointer',
                            padding: '0.5rem',
                            borderRadius: '50%',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            transition: 'all 0.2s'
                        }}
                        onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                        onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
                    >
                        <X size={20} />
                    </button>
                </div>

                {/* Content */}
                <div
                    style={{ padding: '1.5rem', overflowY: 'auto', flex: 1 }}
                >
                    {/* Channel Info */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '1.5rem' }}>
                        <div style={{
                            width: '40px',
                            height: '40px',
                            borderRadius: '10px',
                            background: 'var(--color-bg-tertiary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: 'var(--color-text-secondary)'
                        }}>
                            <Send size={20} />
                        </div>
                        <div>
                            <div className="text-muted" style={{ fontSize: '0.75rem', marginBottom: '0.25rem' }}>Канал</div>
                            <div style={{ fontWeight: 600 }}>{post.channel?.name || `Channel #${post.channel_id}`}</div>
                        </div>
                    </div>

                    {/* Dates */}
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1.5rem' }}>
                        <div style={{ padding: '1rem', background: 'var(--color-bg-tertiary)', borderRadius: '12px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.5rem', color: 'var(--color-text-muted)' }}>
                                <Calendar size={14} />
                                <span style={{ fontSize: '0.75rem' }}>Создано</span>
                            </div>
                            <div style={{ fontSize: '0.9rem', fontWeight: 500 }}>
                                {format(new Date(post.created_at), 'd MMMM yyyy, HH:mm', { locale: ru })}
                            </div>
                        </div>
                        {/* Status-based Date */}
                        {(post.scheduled_at || post.published_at) && (
                            <div style={{
                                padding: '1rem',
                                background: post.status === 'published' ? 'rgba(34, 197, 94, 0.1)' :
                                    post.status === 'failed' ? 'rgba(230, 57, 70, 0.1)' :
                                        'rgba(245, 158, 11, 0.1)',
                                borderRadius: '12px',
                                border: `1px solid ${post.status === 'published' ? 'rgba(34, 197, 94, 0.2)' :
                                    post.status === 'failed' ? 'rgba(230, 57, 70, 0.2)' :
                                        'rgba(245, 158, 11, 0.2)'}`
                            }}>
                                <div style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    marginBottom: '0.5rem',
                                    color: post.status === 'published' ? '#22c55e' :
                                        post.status === 'failed' ? 'var(--color-red)' :
                                            '#f59e0b'
                                }}>
                                    {post.status === 'published' ? <CheckCircle2 size={14} /> :
                                        post.status === 'failed' ? <AlertCircle size={14} /> :
                                            <Clock size={14} />}
                                    <span style={{ fontSize: '0.75rem' }}>
                                        {post.status === 'published' ? 'Опубликовано' :
                                            post.status === 'failed' ? 'Ошибка публикации' :
                                                'Запланировано'}
                                    </span>
                                </div>
                                <div style={{
                                    fontSize: '0.9rem',
                                    fontWeight: 500,
                                    color: post.status === 'published' ? '#22c55e' :
                                        post.status === 'failed' ? 'var(--color-red)' :
                                            '#f59e0b'
                                }}>
                                    {post.is_recurring && post.recurring_end_date ? (
                                        <>
                                            {format(new Date(post.scheduled_at!), 'dd', { locale: ru })}-
                                            {format(new Date(post.recurring_end_date), 'dd MMM', { locale: ru })}
                                            {' '}
                                            {format(new Date(post.scheduled_at!), 'HH:mm', { locale: ru })}
                                        </>
                                    ) : (
                                        format(new Date(post.published_at || post.scheduled_at!), 'd MMMM yyyy, HH:mm', { locale: ru })
                                    )}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Post Text - Editable */}
                    <div style={{ marginBottom: '1.5rem' }}>
                        <div className="text-muted" style={{ fontSize: '0.875rem', marginBottom: '0.75rem' }}>
                            Текст поста {isEditable && <span style={{ color: 'var(--color-primary)' }}>(редактируется)</span>}
                        </div>
                        {isEditable ? (
                            <textarea
                                value={editedText}
                                onChange={(e) => handleTextChange(e.target.value)}
                                style={{
                                    width: '100%',
                                    minHeight: '150px',
                                    background: 'var(--color-bg-tertiary)',
                                    padding: '1.25rem',
                                    borderRadius: '12px',
                                    border: '1px solid var(--color-border)',
                                    color: 'var(--color-text)',
                                    fontSize: '0.9375rem',
                                    lineHeight: 1.6,
                                    resize: 'vertical',
                                    fontFamily: 'inherit'
                                }}
                            />
                        ) : (
                            <div style={{
                                background: 'var(--color-bg-tertiary)',
                                padding: '1.25rem',
                                borderRadius: '12px',
                                whiteSpace: 'pre-wrap',
                                lineHeight: 1.6,
                                fontSize: '0.9375rem',
                                border: '1px solid var(--color-border)'
                            }}>
                                {post.content_text}
                            </div>
                        )}
                    </div>

                    {/* Media Section */}
                    <div>
                        <div className="text-muted" style={{ fontSize: '0.875rem', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                                {getMediaIcon(editedMediaType)}
                                <span>Вложения {editedMediaType !== 'none' && `(${editedMediaType})`}</span>
                            </div>
                            {isEditable && (
                                <div style={{ display: 'flex', gap: '0.5rem' }}>
                                    <input
                                        ref={fileInputRef}
                                        type="file"
                                        accept="image/*,video/*,.pdf,.doc,.docx"
                                        onChange={handleFileUpload}
                                        style={{ display: 'none' }}
                                    />
                                    <button
                                        onClick={() => fileInputRef.current?.click()}
                                        disabled={isUploading}
                                        className="btn btn-sm btn-secondary"
                                        style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}
                                    >
                                        <Upload size={14} />
                                        {isUploading ? 'Загрузка...' : 'Загрузить'}
                                    </button>
                                    {editedMediaUrl && (
                                        <button
                                            onClick={handleRemoveMedia}
                                            className="btn btn-sm btn-danger"
                                        >
                                            Удалить
                                        </button>
                                    )}
                                </div>
                            )}
                        </div>

                        {editedMediaUrl ? (
                            <div style={{
                                background: 'var(--color-bg-tertiary)',
                                borderRadius: '12px',
                                overflow: 'hidden',
                                border: '1px solid var(--color-border)'
                            }}>
                                {editedMediaType === 'photo' ? (
                                    <img
                                        src={editedMediaUrl.startsWith('http') ? `/api/media-proxy?url=${encodeURIComponent(editedMediaUrl)}` : `${import.meta.env.VITE_API_URL}${editedMediaUrl}`}
                                        alt="Post attachment"
                                        style={{ width: '100%', maxHeight: '300px', objectFit: 'contain', display: 'block' }}
                                    />
                                ) : editedMediaType === 'video' ? (
                                    <video
                                        src={editedMediaUrl.startsWith('http') ? `/api/media-proxy?url=${encodeURIComponent(editedMediaUrl)}` : `${import.meta.env.VITE_API_URL}${editedMediaUrl}`}
                                        controls
                                        style={{ width: '100%', maxHeight: '300px', display: 'block' }}
                                    />
                                ) : (
                                    <div style={{ padding: '2rem', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1rem', color: 'var(--color-text-secondary)' }}>
                                        <File size={48} strokeWidth={1} />
                                        <a
                                            href={editedMediaUrl.startsWith('http') ? `/api/media-proxy?url=${encodeURIComponent(editedMediaUrl)}` : `${import.meta.env.VITE_API_URL}${editedMediaUrl}`}
                                            target="_blank"
                                            rel="noreferrer"
                                            className="btn btn-secondary"
                                            style={{ display: 'inline-flex', alignItems: 'center', gap: '0.5rem' }}
                                        >
                                            Скачать файл
                                        </a>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div style={{
                                background: 'var(--color-bg-tertiary)',
                                padding: '2rem',
                                borderRadius: '12px',
                                border: '1px dashed var(--color-border)',
                                textAlign: 'center',
                                color: 'var(--color-text-muted)'
                            }}>
                                Нет вложений
                            </div>
                        )}
                    </div>
                </div>

                {/* Footer with Actions */}
                <div style={{
                    padding: '1.5rem',
                    borderTop: '1px solid var(--color-border)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                }}>
                    {/* Left side - Delete */}
                    <button
                        onClick={handleDelete}
                        disabled={deleteMutation.isPending}
                        className="btn icon-btn"
                        style={{
                            color: 'var(--color-red)',
                            background: 'transparent',
                            border: '1px solid var(--color-red)',
                        }}
                        title="Удалить пост"
                    >
                        <Trash2 size={18} />
                    </button>

                    {/* Right side - Stop and Save */}
                    <div style={{ display: 'flex', gap: '0.75rem' }}>
                        {isEditable && post.status === 'scheduled' && (
                            <button
                                onClick={handlePause}
                                disabled={pauseMutation.isPending}
                                className="btn btn-secondary"
                                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}
                            >
                                <StopCircle size={18} />
                                Пауза
                            </button>
                        )}

                        {post.status === 'draft' && post.scheduled_at && (
                            <button
                                onClick={() => resumeMutation.mutate()}
                                disabled={resumeMutation.isPending}
                                className="btn btn-success"
                                style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#22c55e', borderColor: '#22c55e' }}
                            >
                                <Play size={18} />
                                Продолжить
                            </button>
                        )}

                        {isEditable && (
                            <button
                                onClick={handleSave}
                                disabled={!hasChanges || updateMutation.isPending}
                                className="btn btn-primary"
                                style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.5rem',
                                    opacity: hasChanges ? 1 : 0.5,
                                    cursor: hasChanges ? 'pointer' : 'not-allowed'
                                }}
                            >
                                <Save size={18} />
                                {updateMutation.isPending ? 'Сохранение...' : 'Сохранить'}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
