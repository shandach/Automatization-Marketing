import { useQuery } from '@tanstack/react-query';
import {
    FileText,
    Megaphone,
    Radio,
    TrendingUp,
    Clock,
    CheckCircle2,
    AlertCircle,
    Calendar
} from 'lucide-react';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { healthApi, postsApi, campaignsApi, channelsApi } from '../api';
import './Dashboard.css';
import WeatherHeader from '../components/WeatherHeader';

interface StatCardProps {
    title: string;
    value: string | number;
    icon: React.ElementType;
    trend?: string;
    color?: string;
}

function StatCard({ title, value, icon: Icon, trend, color = 'primary' }: StatCardProps) {
    return (
        <div className={`stat-card stat-card-${color}`}>
            <div className="stat-icon">
                <Icon size={24} />
            </div>
            <div className="stat-content">
                <span className="stat-value">{value}</span>
                <span className="stat-title">{title}</span>
                {trend && <span className="stat-trend">{trend}</span>}
            </div>
        </div>
    );
}

export default function Dashboard() {
    const { data: health } = useQuery({
        queryKey: ['health'],
        queryFn: () => healthApi.check(),
        refetchInterval: 30000,
    });

    const { data: posts } = useQuery({
        queryKey: ['posts', { limit: 5 }],
        queryFn: () => postsApi.getAll({ limit: 5 }),
        refetchInterval: 10000,
    });

    const { data: campaigns } = useQuery({
        queryKey: ['campaigns', { limit: 5 }],
        queryFn: () => campaignsApi.getAll({ limit: 5 }),
        refetchInterval: 10000,
    });

    const { data: channels } = useQuery({
        queryKey: ['channels'],
        queryFn: () => channelsApi.getAll(),
        refetchInterval: 30000,
    });

    const healthData = health?.data;
    const dbStats = healthData?.checks?.database;

    const getStatusColor = (status: string) => {
        const colors: Record<string, string> = {
            draft: 'info',
            scheduled: 'warning',
            published: 'success',
            failed: 'error',
            active: 'success',
            paused: 'warning',
        };
        return colors[status] || 'info';
    };

    return (
        <div className="dashboard page animate-fade-in">
            <div className="page-header" style={{ position: 'relative', overflow: 'hidden' }}>
                <WeatherHeader />
                <div style={{ position: 'relative', zIndex: 10 }}>
                    <h1>Дашборд</h1>
                    <p className="text-muted">Обзор системы автопубликации</p>
                </div>
            </div>

            {/* Stats */}
            <div className="stats-grid grid grid-4">
                <StatCard
                    title="Запланировано"
                    value={dbStats?.pending_posts || 0}
                    icon={Clock}
                    color="warning"
                />
                <StatCard
                    title="Опубликовано за 24ч"
                    value={dbStats?.published_last_24h || 0}
                    icon={CheckCircle2}
                    color="success"
                />
                <StatCard
                    title="Ошибок за 24ч"
                    value={dbStats?.failed_last_24h || 0}
                    icon={AlertCircle}
                    color="error"
                />
                <StatCard
                    title="Каналов"
                    value={channels?.data?.length || 0}
                    icon={Radio}
                    color="info"
                />
            </div>

            {/* System Status */}
            <div className="system-status card">
                <div className="card-header">
                    <h3 className="card-title">Статус системы</h3>
                    <span className={`badge badge-${healthData?.status === 'healthy' ? 'success' : 'error'}`}>
                        {healthData?.status === 'healthy' ? 'Работает' : 'Проблема'}
                    </span>
                </div>
                <div className="status-grid">
                    <div className="status-item">
                        <span className="status-label">Telegram Bot</span>
                        <span
                            className={`status-value ${healthData?.checks?.telegram_bot?.status === 'ok' ? 'success' : 'error'}`}
                            title={healthData?.checks?.telegram_bot?.info}
                            style={{
                                maxWidth: '300px',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                display: 'inline-block'
                            }}
                        >
                            {healthData?.checks?.telegram_bot?.status === 'ok'
                                ? `@${healthData?.checks?.telegram_bot?.info}`
                                : 'Ошибка подключения'}
                        </span>
                    </div>
                    <div className="status-item">
                        <span className="status-label">База данных</span>
                        <span className={`status-value ${dbStats?.status === 'ok' ? 'success' : 'error'}`}>
                            {dbStats?.status === 'ok' ? 'Подключена' : 'Ошибка'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Recent content */}
            <div className="grid grid-2">
                {/* Recent Posts */}
                <div className="card static-card">
                    <div className="card-header">
                        <h3 className="card-title">
                            <FileText size={18} />
                            Последние публикации
                        </h3>
                    </div>
                    <div className="recent-list">
                        {posts?.data?.length ? (
                            posts.data.map((post: { id: number; content_text: string; status: string; scheduled_at?: string }) => (
                                <div key={post.id} className="recent-item">
                                    <div className="recent-content">
                                        <p className="recent-text">{post.content_text.slice(0, 60)}...</p>
                                        {post.scheduled_at && (
                                            <span className="recent-date">
                                                <Calendar size={12} />
                                                {format(new Date(post.scheduled_at), 'dd MMM HH:mm', { locale: ru })}
                                            </span>
                                        )}
                                    </div>
                                    <span className={`badge badge-${getStatusColor(post.status)}`}>
                                        {post.status}
                                    </span>
                                </div>
                            ))
                        ) : (
                            <p className="empty-text">Нет публикаций</p>
                        )}
                    </div>
                </div>

                {/* Active Campaigns */}
                <div className="card static-card">
                    <div className="card-header">
                        <h3 className="card-title">
                            <Megaphone size={18} />
                            Активные кампании
                        </h3>
                    </div>
                    <div className="recent-list">
                        {campaigns?.data?.length ? (
                            campaigns.data.map((campaign: { id: number; name: string; status: string; start_date?: string }) => (
                                <div key={campaign.id} className="recent-item">
                                    <div className="recent-content">
                                        <p className="recent-text">{campaign.name}</p>
                                        {campaign.start_date && (
                                            <span className="recent-date">
                                                <TrendingUp size={12} />
                                                {format(new Date(campaign.start_date), 'dd MMM yyyy', { locale: ru })}
                                            </span>
                                        )}
                                    </div>
                                    <span className={`badge badge-${getStatusColor(campaign.status)}`}>
                                        {campaign.status}
                                    </span>
                                </div>
                            ))
                        ) : (
                            <p className="empty-text">Нет кампаний</p>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
