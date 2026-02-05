import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    PieChart,
    Pie,
    Cell
} from 'recharts';
import { analyticsApi } from '../api';
import './Analytics.css';

const STATUS_COLORS: Record<string, string> = {
    published: '#10b981', // green
    cancelled: '#ef4444', // red
    draft: '#3b82f6',     // blue
    scheduled: '#eab308', // yellow
};

// Fallback color
const DEFAULT_COLOR = '#9ca3af';

export default function Analytics() {
    const [days, setDays] = useState(30);

    const { data: statsResponse, isLoading } = useQuery({
        queryKey: ['analytics', days],
        queryFn: () => analyticsApi.getStats(days),
    });

    const stats = statsResponse?.data;

    if (isLoading) {
        return <div className="page loading">Загрузка аналитики...</div>;
    }

    if (!stats) {
        return <div className="page error">Нет данных</div>;
    }

    // Prepare data for PieChart
    const statusData = stats.posts_by_status.map((item: { status: string; count: number }) => ({
        name: item.status,
        value: item.count
    }));

    return (
        <div className="page animate-fade-in">
            <div className="page-header">
                <div>
                    <h1>Аналитика</h1>
                    <p className="text-muted">Статистика публикаций за последние {days} дней</p>
                </div>
                <select
                    className="select-input"
                    value={days}
                    onChange={(e) => setDays(Number(e.target.value))}
                >
                    <option value="7">7 дней</option>
                    <option value="14">14 дней</option>
                    <option value="30">30 дней</option>
                    <option value="90">90 дней</option>
                </select>
            </div>

            <div className="stats-grid grid grid-2 mb-8">
                <div className="stat-card">
                    <div className="stat-value">{stats.total_posts}</div>
                    <div className="stat-title">Всего постов</div>
                </div>
                <div className="stat-card">
                    <div className="stat-value">{stats.active_posts}</div>
                    <div className="stat-title">Активных (Pub/Sched)</div>
                </div>
            </div>

            <div className="charts-container grid grid-2 gap-6">
                <div className="card chart-card">
                    <h3>Активность публикаций</h3>
                    <div className="chart-wrapper">
                        <ResponsiveContainer width="100%" height={300}>
                            <AreaChart data={stats.daily_posts}>
                                <defs>
                                    <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="var(--color-accent-primary)" stopOpacity={0.8} />
                                        <stop offset="95%" stopColor="var(--color-accent-primary)" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
                                <XAxis dataKey="date" fontSize={12} tickMargin={10} />
                                <YAxis fontSize={12} />
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: 'var(--bg-card)',
                                        borderColor: 'var(--border-color)',
                                        color: 'var(--text-primary)'
                                    }}
                                />
                                <Area
                                    type="monotone"
                                    dataKey="count"
                                    stroke="var(--color-accent-primary)"
                                    fillOpacity={1}
                                    fill="url(#colorCount)"
                                    name="Посты"
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                <div className="card chart-card">
                    <h3>Статусы постов</h3>
                    <div className="chart-wrapper">
                        <ResponsiveContainer width="100%" height={300}>
                            <PieChart>
                                <Pie
                                    data={statusData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={60}
                                    outerRadius={80}
                                    paddingAngle={5}
                                    dataKey="value"
                                >
                                    {statusData.map((item: { name: string; value: number }, index: number) => (
                                        <Cell
                                            key={`cell-${index}`}
                                            fill={STATUS_COLORS[item.name.toLowerCase()] || DEFAULT_COLOR}
                                        />
                                    ))}
                                </Pie>
                                <Tooltip />
                                <Legend />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                </div>
            </div>
        </div>
    );
}
