import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Radio, ExternalLink, Trash2, X, Check, XCircle, Edit } from 'lucide-react';
import { channelsApi } from '../api';
import './Channels.css';

interface Channel {
    id: number;
    telegram_id: string;
    name: string;
    description: string | null;
    invite_link: string | null;
    is_active: boolean;
    created_at: string;
}

export default function Channels() {
    const queryClient = useQueryClient();
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingChannel, setEditingChannel] = useState<Channel | null>(null);

    const { data: channels, isLoading } = useQuery({
        queryKey: ['channels'],
        queryFn: () => channelsApi.getAll(),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => channelsApi.delete(id),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['channels'] }),
    });

    const toggleMutation = useMutation({
        mutationFn: ({ id, is_active }: { id: number; is_active: boolean }) =>
            channelsApi.update(id, { is_active }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['channels'] }),
    });

    return (
        <div className="channels-page page animate-fade-in">
            <div className="page-header">
                <div>
                    <h1>Каналы</h1>
                    <p className="text-muted">Telegram каналы для публикаций</p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
                    <Plus size={18} />
                    Добавить канал
                </button>
            </div>

            <div className="channels-grid grid grid-3">
                {isLoading ? (
                    <div className="loading">Загрузка...</div>
                ) : channels?.data?.length ? (
                    channels.data.map((channel: Channel) => (
                        <div key={channel.id} className={`channel-card card ${!channel.is_active ? 'inactive' : ''}`}>
                            <div className="channel-icon">
                                <Radio size={24} />
                            </div>

                            <div className="channel-info">
                                <h3>{channel.name}</h3>
                                <span className="channel-id">{channel.telegram_id}</span>
                                {channel.description && (
                                    <p className="channel-description">{channel.description}</p>
                                )}
                            </div>

                            <div className="channel-status">
                                <span className={`badge ${channel.is_active ? 'badge-success' : 'badge-error'}`}>
                                    {channel.is_active ? 'Активен' : 'Отключён'}
                                </span>
                            </div>

                            <div className="channel-actions">
                                {channel.invite_link && (
                                    <a
                                        href={channel.invite_link}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn btn-secondary btn-sm"
                                    >
                                        <ExternalLink size={14} />
                                        Открыть
                                    </a>
                                )}
                                <button
                                    className="btn btn-secondary btn-sm"
                                    onClick={() => setEditingChannel(channel)}
                                    title="Редактировать"
                                >
                                    <Edit size={14} />
                                </button>
                                <button
                                    className={`btn btn-sm ${channel.is_active ? 'btn-secondary' : 'btn-primary'}`}
                                    onClick={() => toggleMutation.mutate({ id: channel.id, is_active: !channel.is_active })}
                                >
                                    {channel.is_active ? <XCircle size={14} /> : <Check size={14} />}
                                    {channel.is_active ? 'Отключить' : 'Включить'}
                                </button>
                                <button
                                    className="btn btn-danger btn-sm"
                                    onClick={() => {
                                        if (confirm('Вы уверены, что хотите удалить этот канал?')) {
                                            deleteMutation.mutate(channel.id);
                                        }
                                    }}
                                >
                                    <Trash2 size={14} />
                                </button>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="empty-state card">
                        <p>Нет каналов</p>
                        <button className="btn btn-secondary" onClick={() => setShowCreateModal(true)}>
                            Добавить первый канал
                        </button>
                    </div>
                )}
            </div>

            {(showCreateModal || editingChannel) && (
                <ChannelModal
                    channel={editingChannel || undefined}
                    onClose={() => {
                        setShowCreateModal(false);
                        setEditingChannel(null);
                    }}
                />
            )}
        </div>
    );
}

interface ChannelModalProps {
    channel?: Channel;
    onClose: () => void;
}

interface ChannelVerifyInfo {
    success: boolean;
    title?: string;
    type?: string;
    members_count?: number;
    description?: string;
    invite_link?: string;
    photo_url?: string;
    error?: string;
}

function ChannelModal({ channel, onClose }: ChannelModalProps) {
    const queryClient = useQueryClient();
    const [telegramId, setTelegramId] = useState(channel?.telegram_id || '');
    const [name, setName] = useState(channel?.name || '');
    const [description, setDescription] = useState(channel?.description || '');
    const [inviteLink, setInviteLink] = useState(channel?.invite_link || '');

    // Channel verification state
    const [verifyInfo, setVerifyInfo] = useState<ChannelVerifyInfo | null>(null);
    const [isVerifying, setIsVerifying] = useState(false);
    const [lastVerifiedId, setLastVerifiedId] = useState('');

    // Validation errors state
    const [errors, setErrors] = useState<{
        telegramId?: string;
        name?: string;
        general?: string;
    }>({});

    const createMutation = useMutation({
        mutationFn: (data: { telegram_id: string; name: string; description?: string; invite_link?: string }) =>
            channelsApi.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['channels'] });
            onClose();
        },
        onError: (error: any) => {
            const errorMessage = error?.response?.data?.detail || error?.message || 'Ошибка при создании канала';
            setErrors(prev => ({ ...prev, general: errorMessage }));
        },
    });

    const updateMutation = useMutation({
        mutationFn: (data: Partial<Channel>) =>
            channelsApi.update(channel!.id, data as any),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['channels'] });
            onClose();
        },
        onError: (error: any) => {
            const errorMessage = error?.response?.data?.detail || error?.message || 'Ошибка при обновлении канала';
            setErrors(prev => ({ ...prev, general: errorMessage }));
        },
    });

    // Auto-verify channel when ID changes
    const verifyChannel = async (id: string) => {
        if (!id.trim() || id.trim() === lastVerifiedId) return;

        const trimmedId = id.trim();
        if (!trimmedId.startsWith('@') && !trimmedId.startsWith('-')) return;

        setIsVerifying(true);
        setVerifyInfo(null);

        try {
            const response = await channelsApi.verify(trimmedId);
            setVerifyInfo(response.data);
            setLastVerifiedId(trimmedId);

            // Auto-fill name if empty and verification successful
            if (response.data.success && response.data.title && !name.trim()) {
                setName(response.data.title);
            }
            // Auto-fill invite link if available
            if (response.data.success && response.data.invite_link && !inviteLink.trim()) {
                setInviteLink(response.data.invite_link);
            }
            // Auto-fill description if available
            if (response.data.success && response.data.description && !description.trim()) {
                setDescription(response.data.description);
            }
        } catch {
            setVerifyInfo({ success: false, error: 'Ошибка при проверке канала' });
        } finally {
            setIsVerifying(false);
        }
    };

    const getChannelTypeLabel = (type?: string) => {
        switch (type) {
            case 'channel': return 'Канал';
            case 'supergroup': return 'Супергруппа';
            case 'group': return 'Группа';
            default: return type || 'Неизвестно';
        }
    };

    const validateForm = (): boolean => {
        const newErrors: typeof errors = {};

        // Validate Telegram ID
        if (!telegramId.trim()) {
            newErrors.telegramId = 'Telegram ID обязателен для заполнения';
        } else if (!channel) {
            // Only validate format for new channels
            const trimmed = telegramId.trim();
            if (!trimmed.startsWith('@') && !trimmed.startsWith('-')) {
                newErrors.telegramId = 'ID должен начинаться с @ (для публичных) или - (для приватных каналов)';
            }
        }

        // Validate Name
        if (!name.trim()) {
            newErrors.name = 'Название канала обязательно для заполнения';
        } else if (name.trim().length < 2) {
            newErrors.name = 'Название должно быть не менее 2 символов';
        }

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();

        // Clear previous errors
        setErrors({});

        // Validate before submit
        if (!validateForm()) {
            return;
        }

        const data = {
            telegram_id: telegramId.trim(),
            name: name.trim(),
            description: description.trim() || undefined,
            invite_link: inviteLink.trim() || undefined,
        };

        if (channel) {
            updateMutation.mutate(data);
        } else {
            createMutation.mutate(data);
        }
    };

    const isPending = createMutation.isPending || updateMutation.isPending;

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>{channel ? 'Редактировать канал' : 'Добавить канал'}</h2>
                    <button className="icon-btn" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>

                <form onSubmit={handleSubmit}>
                    {/* General Error */}
                    {errors.general && (
                        <div className="form-error-banner" style={{
                            background: 'rgba(230, 57, 70, 0.15)',
                            border: '1px solid var(--color-red)',
                            borderRadius: 'var(--radius-md)',
                            padding: 'var(--space-sm) var(--space-md)',
                            marginBottom: 'var(--space-md)',
                            color: 'var(--color-red)',
                            fontSize: '0.875rem'
                        }}>
                            ⚠️ {errors.general}
                        </div>
                    )}

                    <div className="form-group">
                        <label className="form-label">Telegram ID или @username *</label>
                        <div style={{ display: 'flex', gap: '8px' }}>
                            <input
                                type="text"
                                className={`form-input ${errors.telegramId ? 'input-error' : ''}`}
                                value={telegramId}
                                onChange={(e) => {
                                    setTelegramId(e.target.value);
                                    if (errors.telegramId) setErrors(prev => ({ ...prev, telegramId: undefined }));
                                    setVerifyInfo(null);
                                }}
                                onBlur={() => !channel && verifyChannel(telegramId)}
                                placeholder="@channelname или -1001234567890"
                                disabled={!!channel}
                                style={errors.telegramId ? { borderColor: 'var(--color-red)', flex: 1 } : { flex: 1 }}
                            />
                            {!channel && (
                                <button
                                    type="button"
                                    className="btn btn-secondary"
                                    onClick={() => verifyChannel(telegramId)}
                                    disabled={isVerifying || !telegramId.trim()}
                                    style={{ whiteSpace: 'nowrap' }}
                                >
                                    {isVerifying ? 'Проверка...' : 'Проверить'}
                                </button>
                            )}
                        </div>
                        {errors.telegramId && (
                            <div className="field-error" style={{
                                color: 'var(--color-red)',
                                fontSize: '0.8125rem',
                                marginTop: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px'
                            }}>
                                <span>⚠️</span> {errors.telegramId}
                            </div>
                        )}

                        {/* Channel Preview Card */}
                        {verifyInfo && (
                            <div style={{
                                marginTop: '12px',
                                padding: '12px',
                                borderRadius: 'var(--radius-md)',
                                background: verifyInfo.success ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)',
                                border: `1px solid ${verifyInfo.success ? 'var(--color-success)' : 'var(--color-error)'}`,
                            }}>
                                {verifyInfo.success ? (
                                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                                        {verifyInfo.photo_url ? (
                                            <img
                                                src={verifyInfo.photo_url}
                                                alt={verifyInfo.title}
                                                style={{
                                                    width: '48px',
                                                    height: '48px',
                                                    borderRadius: '50%',
                                                    objectFit: 'cover'
                                                }}
                                            />
                                        ) : (
                                            <div style={{
                                                width: '48px',
                                                height: '48px',
                                                borderRadius: '50%',
                                                background: 'linear-gradient(135deg, #e63946 0%, #ff6b6b 100%)',
                                                display: 'flex',
                                                alignItems: 'center',
                                                justifyContent: 'center',
                                                color: 'white',
                                                fontWeight: 'bold',
                                                fontSize: '1.25rem'
                                            }}>
                                                {verifyInfo.title?.charAt(0) || 'C'}
                                            </div>
                                        )}
                                        <div style={{ flex: 1 }}>
                                            <div style={{
                                                fontWeight: '600',
                                                fontSize: '1rem',
                                                display: 'flex',
                                                alignItems: 'center',
                                                gap: '8px'
                                            }}>
                                                ✅ {verifyInfo.title}
                                            </div>
                                            <div style={{
                                                fontSize: '0.8125rem',
                                                color: 'var(--color-text-muted)',
                                                marginTop: '2px'
                                            }}>
                                                {getChannelTypeLabel(verifyInfo.type)}
                                                {verifyInfo.members_count && (
                                                    <span> • {verifyInfo.members_count.toLocaleString()} участников</span>
                                                )}
                                            </div>
                                            {verifyInfo.description && (
                                                <div style={{
                                                    fontSize: '0.75rem',
                                                    color: 'var(--color-text-muted)',
                                                    marginTop: '4px',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap'
                                                }}>
                                                    {verifyInfo.description}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                ) : (
                                    <div style={{
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        color: 'var(--color-red)'
                                    }}>
                                        <span>❌</span>
                                        <span style={{ fontSize: '0.875rem' }}>{verifyInfo.error}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        {!channel && !errors.telegramId && !verifyInfo && (
                            <small className="form-hint">
                                Для публичных каналов: @username<br />
                                Для приватных: перешлите сообщение из группы → @userinfobot (в ЛС)
                            </small>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">Название *</label>
                        <input
                            type="text"
                            className={`form-input ${errors.name ? 'input-error' : ''}`}
                            value={name}
                            onChange={(e) => {
                                setName(e.target.value);
                                if (errors.name) setErrors(prev => ({ ...prev, name: undefined }));
                            }}
                            placeholder="Название канала"
                            style={errors.name ? { borderColor: 'var(--color-red)' } : {}}
                        />
                        {errors.name && (
                            <div className="field-error" style={{
                                color: 'var(--color-red)',
                                fontSize: '0.8125rem',
                                marginTop: '4px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: '4px'
                            }}>
                                <span>⚠️</span> {errors.name}
                            </div>
                        )}
                    </div>

                    <div className="form-group">
                        <label className="form-label">Описание</label>
                        <textarea
                            className="form-input"
                            rows={2}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Краткое описание..."
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Ссылка на канал</label>
                        <input
                            type="url"
                            className="form-input"
                            value={inviteLink}
                            onChange={(e) => setInviteLink(e.target.value)}
                            placeholder="https://t.me/..."
                        />
                    </div>

                    <div className="modal-actions">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>
                            Отмена
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={isPending}
                        >
                            {isPending ? 'Сохранение...' : (channel ? 'Сохранить' : 'Добавить')}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
