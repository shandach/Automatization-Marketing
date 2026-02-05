import { useState } from 'react';
import { useQuery, useMutation, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Plus, Calendar, Send, X, Trash2 } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { postsApi, channelsApi } from '../api';
import CreatePostModal from '../components/CreatePostModal';
import PostDetailModal from '../components/PostDetailModal';
import './Posts.css';

interface Post {
    id: number;
    content_text: string;
    media_type: string;
    media_url: string | null;
    status: string;
    scheduled_at: string | null;
    published_at: string | null;
    channel_id: number;
    channel?: { name: string };
    created_at: string;
}

export default function Posts() {
    const queryClient = useQueryClient();
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [selectedPost, setSelectedPost] = useState<Post | null>(null);
    const [selectedStatus, setSelectedStatus] = useState<string>('');

    const { data: posts, isLoading } = useQuery({
        queryKey: ['posts', { status_filter: selectedStatus }],
        queryFn: () => postsApi.getAll({ status_filter: selectedStatus || undefined, limit: 50 }),
        refetchInterval: 10000,
        placeholderData: keepPreviousData,
    });

    const { data: channels } = useQuery({
        queryKey: ['channels'],
        queryFn: () => channelsApi.getAll(),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => postsApi.delete(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] }),
    });

    const cancelMutation = useMutation({
        mutationFn: (id: number) => postsApi.cancel(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['posts'] }),
    });

    const getStatusBadge = (status: string) => {
        const badges: Record<string, { class: string; label: string }> = {
            draft: { class: 'info', label: 'Черновик' },
            scheduled: { class: 'warning', label: 'Запланировано' },
            publishing: { class: 'info', label: 'Публикуется' },
            published: { class: 'success', label: 'Опубликовано' },
            failed: { class: 'error', label: 'Ошибка' },
            cancelled: { class: 'error', label: 'Отменено' },
        };
        return badges[status] || { class: 'info', label: status };
    };

    return (
        <div className="posts-page page animate-fade-in">
            <div className="page-header">
                <div>
                    <h1>Публикации</h1>
                    <p className="text-muted">Управление постами для Telegram каналов</p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
                    <Plus size={18} />
                    Создать пост
                </button>
            </div>

            {/* Filters */}
            <div className="filters" style={{ padding: '0.5rem', display: 'inline-flex', gap: '0.25rem', background: 'rgba(255, 255, 255, 0.05)', borderRadius: '12px' }}>
                {[
                    { value: '', label: 'Все' },
                    { value: 'draft', label: 'Черновики' },
                    { value: 'scheduled', label: 'Планируемые' },
                    { value: 'published', label: 'Опубликовано' },
                    { value: 'failed', label: 'Ошибки' },
                ].map((status) => (
                    <div
                        key={status.value}
                        onClick={() => setSelectedStatus(status.value)}
                        style={{
                            position: 'relative',
                            padding: '0.5rem 1rem',
                            cursor: 'pointer',
                            color: selectedStatus === status.value ? '#fff' : 'var(--color-text-secondary)',
                            zIndex: 1,
                            transition: 'color 0.2s',
                            fontWeight: 500,
                            borderRadius: '8px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                        }}
                    >
                        {selectedStatus === status.value && (
                            <motion.div
                                layoutId="status-indicator"
                                style={{
                                    position: 'absolute',
                                    inset: 0,
                                    background: 'var(--color-red)',
                                    borderRadius: '8px',
                                    zIndex: -1,
                                }}
                                transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                            />
                        )}
                        {status.label}
                    </div>
                ))}
            </div>

            {/* Posts List */}
            <div className="posts-list">
                {isLoading ? (
                    <div className="loading">Загрузка...</div>
                ) : posts?.data?.length ? (
                    posts.data.map((post: Post, index: number) => {
                        const badge = getStatusBadge(post.status);
                        return (
                            <motion.div
                                key={post.id}
                                className="post-card card"
                                onClick={() => setSelectedPost(post)}
                                style={{ cursor: 'pointer' }}
                                initial={{ opacity: 0, y: 50, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                transition={{
                                    duration: 0.4,
                                    delay: index * 0.05,
                                    ease: [0.25, 0.4, 0.25, 1], // fluid fountain-like curve
                                }}
                                whileHover={{ y: -4, transition: { duration: 0.2, delay: 0 } }}
                            >
                                <div className="post-header">
                                    <span className={`badge badge-${badge.class}`}>{badge.label}</span>
                                    <div className="post-actions">
                                        {post.status === 'scheduled' && (
                                            <button
                                                className="icon-btn"
                                                title="Отменить"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    cancelMutation.mutate(post.id);
                                                }}
                                            >
                                                <X size={16} />
                                            </button>
                                        )}
                                        {(post.status === 'draft' || post.status === 'failed') && (
                                            <button
                                                className="icon-btn"
                                                title="Удалить"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    deleteMutation.mutate(post.id);
                                                }}
                                            >
                                                <Trash2 size={16} />
                                            </button>
                                        )}
                                    </div>
                                </div>

                                <p className="post-content">{post.content_text}</p>

                                <div className="post-meta">
                                    <span className="meta-item">
                                        <Send size={14} />
                                        {post.channel?.name || `Канал #${post.channel_id}`}
                                    </span>
                                    {post.scheduled_at && (
                                        <span className="meta-item">
                                            <Calendar size={14} />
                                            {format(new Date(post.scheduled_at), 'd MMM HH:mm', { locale: ru })}
                                        </span>
                                    )}
                                </div>
                            </motion.div>
                        );
                    })
                ) : (
                    <div className="empty-state card">
                        <p>Нет публикаций</p>
                        <button className="btn btn-secondary" onClick={() => setShowCreateModal(true)}>
                            Создать первый пост
                        </button>
                    </div>
                )}
            </div>

            {/* Create Modal */}
            {showCreateModal && (
                <CreatePostModal
                    channels={channels?.data || []}
                    onClose={() => setShowCreateModal(false)}
                />
            )}

            {/* Post Detail Modal */}
            {selectedPost && (
                <PostDetailModal
                    post={selectedPost}
                    onClose={() => setSelectedPost(null)}
                />
            )}
        </div>
    );
}
