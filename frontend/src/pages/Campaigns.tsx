import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Play, Pause, Trash2, Calendar, Edit } from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { campaignsApi } from '../api';
import CampaignModal from '../components/CampaignModal';
import './Campaigns.css';

interface Campaign {
    id: number;
    name: string;
    description: string | null;
    status: string;
    start_date: string | null;
    end_date: string | null;
    created_at: string;
    stats?: {
        total_posts: number;
        published_posts: number;
        failed_posts: number;
        scheduled_posts: number;
    };
}

export default function Campaigns() {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingCampaign, setEditingCampaign] = useState<Campaign | undefined>(undefined);

    const { data: campaigns, isLoading } = useQuery({
        queryKey: ['campaigns'],
        queryFn: () => campaignsApi.getAll({ limit: 50 }),
        refetchInterval: 10000,
    });

    const activateMutation = useMutation({
        mutationFn: (id: number) => campaignsApi.activate(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
    });

    const pauseMutation = useMutation({
        mutationFn: (id: number) => campaignsApi.pause(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => campaignsApi.delete(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['campaigns'] }),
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

    return (
        <div className="campaigns-page page animate-fade-in">
            <div className="page-header">
                <div>
                    <h1>Кампании</h1>
                    <p className="text-muted">Управление маркетинговыми кампаниями</p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
                    <Plus size={18} />
                    Создать кампанию
                </button>
            </div>

            <div className="campaigns-grid grid grid-3">
                {isLoading ? (
                    <div className="loading">Загрузка...</div>
                ) : campaigns?.data?.length ? (
                    campaigns.data.map((campaign: Campaign) => {
                        const badge = getStatusBadge(campaign.status);
                        return (
                            <div
                                key={campaign.id}
                                className="campaign-card card hover:shadow-lg transition-shadow cursor-pointer"
                                onClick={() => navigate(`/campaigns/${campaign.id}`)}
                            >
                                <div className="campaign-header">
                                    <h3>{campaign.name}</h3>
                                    <span className={`badge badge-${badge.class}`}>{badge.label}</span>
                                </div>

                                {campaign.description && (
                                    <p className="campaign-description">{campaign.description}</p>
                                )}

                                {campaign.stats && campaign.stats.total_posts > 0 && (
                                    <div className="campaign-stats-mini">
                                        <span title="Всего постов" className="stat-badge">
                                            📝 {campaign.stats.total_posts}
                                        </span>
                                        {campaign.stats.published_posts > 0 && (
                                            <span title="Опубликовано" className="stat-badge success">
                                                ✅ {campaign.stats.published_posts}
                                            </span>
                                        )}
                                        {campaign.stats.scheduled_posts > 0 && (
                                            <span title="Запланировано" className="stat-badge warning">
                                                🕒 {campaign.stats.scheduled_posts}
                                            </span>
                                        )}
                                        {campaign.stats.failed_posts > 0 && (
                                            <span title="Ошибки" className="stat-badge error">
                                                ❌ {campaign.stats.failed_posts}
                                            </span>
                                        )}
                                    </div>
                                )}

                                <div className="campaign-dates">
                                    {campaign.start_date && (
                                        <span className="date-item">
                                            <Calendar size={14} />
                                            {format(new Date(campaign.start_date), 'dd MMM yyyy', { locale: ru })}
                                        </span>
                                    )}
                                    {campaign.end_date && (
                                        <span className="date-item">
                                            → {format(new Date(campaign.end_date), 'dd MMM yyyy', { locale: ru })}
                                        </span>
                                    )}
                                </div>

                                <div className="campaign-actions" onClick={(e) => e.stopPropagation()}>
                                    {campaign.status === 'draft' && (
                                        <button
                                            className="btn btn-primary btn-sm"
                                            onClick={() => activateMutation.mutate(campaign.id)}
                                        >
                                            <Play size={14} />
                                            Запустить
                                        </button>
                                    )}
                                    {campaign.status === 'active' && (
                                        <button
                                            className="btn btn-secondary btn-sm"
                                            onClick={() => pauseMutation.mutate(campaign.id)}
                                        >
                                            <Pause size={14} />
                                            Пауза
                                        </button>
                                    )}
                                    {campaign.status === 'paused' && (
                                        <button
                                            className="btn btn-primary btn-sm"
                                            onClick={() => activateMutation.mutate(campaign.id)}
                                        >
                                            <Play size={14} />
                                            Продолжить
                                        </button>
                                    )}
                                    {(campaign.status === 'draft' || campaign.status === 'cancelled') && (
                                        <button
                                            className="btn btn-danger btn-sm"
                                            onClick={() => deleteMutation.mutate(campaign.id)}
                                        >
                                            <Trash2 size={14} />
                                        </button>
                                    )}
                                    <button
                                        className="btn btn-secondary btn-sm"
                                        onClick={() => setEditingCampaign(campaign)}
                                        title="Редактировать"
                                    >
                                        <Edit size={14} />
                                    </button>
                                </div>
                            </div>
                        );
                    })
                ) : (
                    <div className="empty-state card">
                        <p>Нет кампаний</p>
                        <button className="btn btn-secondary" onClick={() => setShowCreateModal(true)}>
                            Создать первую кампанию
                        </button>
                    </div>
                )}
            </div>

            {showCreateModal && (
                <CampaignModal onClose={() => setShowCreateModal(false)} />
            )}

            {editingCampaign && (
                <CampaignModal
                    campaign={editingCampaign}
                    onClose={() => setEditingCampaign(undefined)}
                />
            )}
        </div>
    );
}


