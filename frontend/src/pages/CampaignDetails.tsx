import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Calendar, Edit, Trash2, Plus } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { campaignsApi, postsApi, channelsApi } from '../api';
import CampaignModal from '../components/CampaignModal';
import CreatePostModal from '../components/CreatePostModal';
import PostDetailModal from '../components/PostDetailModal';
import './Campaigns.css'; // Re-use styles for badges

export default function CampaignDetails() {
    const { id } = useParams<{ id: string }>();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const campaignId = Number(id);
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [isCreatePostModalOpen, setIsCreatePostModalOpen] = useState(false);
    const [selectedPost, setSelectedPost] = useState<any>(null);

    const { data: campaign, isLoading: isCampaignLoading } = useQuery({
        queryKey: ['campaign', campaignId],
        queryFn: () => campaignsApi.getById(campaignId).then(res => res.data),
        enabled: !!campaignId,
    });

    const { data: posts, isLoading: isPostsLoading } = useQuery({
        queryKey: ['posts', { campaign_id: campaignId }],
        queryFn: () => postsApi.getAll({ campaign_id: campaignId, limit: 100 }).then(res => res.data),
        enabled: !!campaignId,
    });

    const { data: channelsData } = useQuery({
        queryKey: ['channels'],
        queryFn: () => channelsApi.getAll().then(res => res.data),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => campaignsApi.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['campaigns'] });
            navigate('/campaigns');
        },
    });

    const getStatusBadge = (status: string) => {
        const badges: Record<string, { class: string; label: string }> = {
            draft: { class: 'info', label: 'Черновик' },
            active: { class: 'success', label: 'Активна' },
            paused: { class: 'warning', label: 'Пауза' },
            completed: { class: 'info', label: 'Завершена' },
            cancelled: { class: 'error', label: 'Отменена' },
        };
        return badges[status] || { class: 'info', label: status };
    };

    const getPostStatusBadge = (status: string) => {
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

    if (isCampaignLoading) {
        return <div className="page loading">Загрузка кампании...</div>;
    }

    if (!campaign) {
        return <div className="page error">Кампания не найдена</div>;
    }

    const badge = getStatusBadge(campaign.status);
    const channels = channelsData || [];

    return (
        <div className="page animate-fade-in w-full">
            <div className="page-header flex flex-row justify-between items-center w-full">
                <div className="flex items-center gap-4">
                    <button className="icon-btn" onClick={() => navigate('/campaigns')}>
                        <ArrowLeft size={24} />
                    </button>
                    <div>
                        <div className="flex items-center gap-3">
                            <h1 className="mb-0">{campaign.name}</h1>
                            <span className={`badge badge-${badge.class}`}>{badge.label}</span>
                        </div>
                        <p className="text-muted mt-1">Детальный просмотр кампании</p>
                    </div>
                </div>

                <div className="flex gap-2 ml-auto">
                    <button
                        className="btn btn-secondary"
                        onClick={() => setIsEditModalOpen(true)}
                    >
                        <Edit size={18} />
                        Редактировать
                    </button>
                    <button
                        className="btn btn-danger"
                        onClick={() => {
                            if (confirm('Вы уверены, что хотите удалить кампанию?')) {
                                deleteMutation.mutate(campaign.id);
                            }
                        }}
                    >
                        <Trash2 size={18} />
                    </button>
                </div>
            </div>

            <div className="grid grid-3 gap-6 mb-8">
                <div className="card col-span-2">
                    <h3>Описание</h3>
                    <p className="text-lg">{campaign.description || 'Нет описания'}</p>

                    <div className="mt-6 flex gap-8">
                        <div>
                            <span className="text-muted text-sm block mb-1">Дата начала</span>
                            <div className="flex items-center gap-2 font-medium">
                                <Calendar size={18} className="text-primary" />
                                {campaign.start_date ? format(new Date(campaign.start_date), 'dd MMM yyyy', { locale: ru }) : '-'}
                            </div>
                        </div>
                        <div>
                            <span className="text-muted text-sm block mb-1">Дата окончания</span>
                            <div className="flex items-center gap-2 font-medium">
                                <Calendar size={18} className="text-primary" />
                                {campaign.end_date ? format(new Date(campaign.end_date), 'dd MMM yyyy', { locale: ru }) : '-'}
                            </div>
                        </div>
                    </div>
                </div>

                <div className="card">
                    <h3>Статистика</h3>
                    <div className="stats-summary mt-4">
                        <div className="stat-row flex justify-between py-2 border-b">
                            <span className="text-muted">Всего постов</span>
                            <span className="font-bold">{posts?.length || 0}</span>
                        </div>
                        {/* Placeholder for real stats later */}
                        <div className="stat-row flex justify-between py-2 border-b">
                            <span className="text-muted">Активных</span>
                            <span className="font-bold text-success">
                                {posts?.filter((p: any) => ['published', 'scheduled', 'publishing'].includes(p.status)).length || 0}
                            </span>
                        </div>
                        <div className="stat-row flex justify-between py-2">
                            <span className="text-muted">Ошибок</span>
                            <span className="font-bold text-error">
                                {posts?.filter((p: any) => ['failed', 'cancelled'].includes(p.status)).length || 0}
                            </span>
                        </div>
                    </div>
                </div>
            </div>

            <div className="posts-section">
                <div className="section-header">
                    <h2>Посты кампании</h2>
                    <button
                        className="btn btn-sm btn-primary"
                        onClick={() => setIsCreatePostModalOpen(true)}
                    >
                        <Plus size={16} />
                        Добавить пост
                    </button>
                </div>

                {isPostsLoading ? (
                    <div className="loading">Загрузка постов...</div>
                ) : posts?.length ? (
                    <div className="posts-list grid gap-4">
                        {posts.map((post: any) => {
                            const postBadge = getPostStatusBadge(post.status);
                            const isRecurring = post.is_recurring && post.recurring_end_date;
                            return (
                                <div
                                    key={post.id}
                                    className="card p-4 flex justify-between items-center"
                                    onClick={() => setSelectedPost(post)}
                                    style={{ cursor: 'pointer', transition: 'transform 0.2s, box-shadow 0.2s' }}
                                    onMouseOver={(e) => {
                                        e.currentTarget.style.transform = 'translateY(-2px)';
                                        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                                    }}
                                    onMouseOut={(e) => {
                                        e.currentTarget.style.transform = 'translateY(0)';
                                        e.currentTarget.style.boxShadow = 'none';
                                    }}
                                >
                                    <div className="post-preview flex-1">
                                        <div className="flex items-center gap-3 mb-2">
                                            <span className={`badge badge-${postBadge.class}`}>{postBadge.label}</span>
                                            {isRecurring && (
                                                <span className="badge" style={{ backgroundColor: '#dc2626', color: 'white' }}>
                                                    #ежедневно
                                                </span>
                                            )}
                                            {post.scheduled_at && (
                                                <span className="text-sm text-muted flex items-center gap-1">
                                                    <Calendar size={12} />
                                                    {isRecurring && post.recurring_end_date ? (
                                                        <>
                                                            {format(new Date(post.scheduled_at), 'dd', { locale: ru })}-
                                                            {format(new Date(post.recurring_end_date), 'dd MMM', { locale: ru })}
                                                            {' '}
                                                            {format(new Date(post.scheduled_at), 'HH:mm', { locale: ru })}
                                                        </>
                                                    ) : (
                                                        format(new Date(post.scheduled_at), 'dd MMM yyyy HH:mm', { locale: ru })
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                        <p className="line-clamp-2">{post.content_text}</p>
                                    </div>
                                    <div className="post-actions ml-4">
                                        {/* Actions can be added here */}
                                    </div>
                                </div>
                            )
                        })}
                    </div>
                ) : (
                    <div className="card p-8 text-center text-muted">
                        В этой кампании пока нет постов.
                    </div>
                )}
            </div>

            {isEditModalOpen && (
                <CampaignModal
                    campaign={campaign}
                    onClose={() => setIsEditModalOpen(false)}
                />
            )}

            {isCreatePostModalOpen && (
                <CreatePostModal
                    channels={channels}
                    campaignId={campaignId}
                    campaign={campaign}
                    onClose={() => {
                        setIsCreatePostModalOpen(false);
                        queryClient.invalidateQueries({ queryKey: ['posts', { campaign_id: campaignId }] });
                    }}
                />
            )}

            {selectedPost && (
                <PostDetailModal
                    post={selectedPost}
                    onClose={() => {
                        setSelectedPost(null);
                        queryClient.invalidateQueries({ queryKey: ['posts', { campaign_id: campaignId }] });
                    }}
                />
            )}
        </div>
    );
}
