
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import { ru } from 'date-fns/locale';
import { api } from '../api';
import './Audit.css';

interface AuditLog {
    id: number;
    action: string;
    entity_type: string;
    entity_id: number;
    changes: any;
    created_at: string;
    username: string;
    user_full_name: string | null;
}

const ACTION_LABELS: Record<string, string> = {
    'login': 'Вход в систему',
    'register': 'Регистрация',
    'create_user': 'Создание пользователя',
    'update_user': 'Изменение пользователя',
    'delete_user': 'Удаление пользователя',
};

export default function Audit() {
    const [page, setPage] = useState(0);
    const limit = 50;

    const { data: logs, isLoading } = useQuery({
        queryKey: ['audit', page],
        queryFn: async () => {
            const res = await api.get('/audit', {
                params: { limit, offset: page * limit }
            });
            return res.data as AuditLog[];
        },
    });

    return (
        <div className="audit-page page animate-fade-in">
            <div className="page-header">
                <div>
                    <h1>Журнал аудита</h1>
                    <p className="text-muted">История действий пользователей в системе</p>
                </div>
            </div>

            <div className="card audit-table-container">
                <table className="audit-table">
                    <thead>
                        <tr>
                            <th>Дата</th>
                            <th>Пользователь</th>
                            <th>Действие</th>
                            <th>Объект</th>
                            <th>Детали</th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            <tr><td colSpan={5} className="loading">Загрузка...</td></tr>
                        ) : logs?.length ? (
                            logs.map((log) => (
                                <tr key={log.id}>
                                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.9em' }}>
                                        {format(new Date(log.created_at), 'dd MMM HH:mm:ss', { locale: ru })}
                                    </td>
                                    <td>
                                        <div style={{ fontWeight: 500 }}>{log.username}</div>
                                        {log.user_full_name && (
                                            <div className="text-muted" style={{ fontSize: '0.8em' }}>{log.user_full_name}</div>
                                        )}
                                    </td>
                                    <td>
                                        <div className="badge badge-info" style={{ display: 'inline-block' }}>
                                            {ACTION_LABELS[log.action] || log.action}
                                        </div>
                                    </td>
                                    <td>
                                        <div style={{ textTransform: 'uppercase', fontSize: '0.8em', fontWeight: 'bold', color: 'var(--color-text-muted)' }}>
                                            {log.entity_type} #{log.entity_id}
                                        </div>
                                    </td>
                                    <td className="changes-cell">
                                        {log.changes ? (
                                            <pre>{JSON.stringify(log.changes, null, 2)}</pre>
                                        ) : (
                                            <span className="text-muted">–</span>
                                        )}
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr><td colSpan={5} className="empty-text">Нет записей</td></tr>
                        )}
                    </tbody>
                </table>
            </div>

            <div style={{ marginTop: '1rem', display: 'flex', gap: '0.5rem', justifyContent: 'center' }}>
                <button
                    className="btn btn-secondary"
                    disabled={page === 0}
                    onClick={() => setPage(p => Math.max(0, p - 1))}
                >
                    Назад
                </button>
                <button
                    className="btn btn-secondary"
                    disabled={!logs || logs.length < limit}
                    onClick={() => setPage(p => p + 1)}
                >
                    Вперед
                </button>
            </div>
        </div>
    );
}
