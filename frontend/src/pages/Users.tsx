import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Trash2, Shield, Check, X, Plus } from 'lucide-react';
import { usersApi } from '../api';
import { useAuthStore } from '../store/authStore';
import './Users.css';

interface User {
    id: number;
    username: string;
    email: string;
    full_name: string | null;
    role: string;
    is_active: boolean;
    created_at: string;
}

export default function Users() {
    const queryClient = useQueryClient();
    const { user: currentUser } = useAuthStore();
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [editingUser, setEditingUser] = useState<User | null>(null);

    const { data: users, isLoading } = useQuery({
        queryKey: ['users'],
        queryFn: () => usersApi.getAll(),
    });

    const deleteMutation = useMutation({
        mutationFn: (id: number) => usersApi.delete(id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
        },
        onError: () => {
            alert('Ошибка при удалении пользователя');
        }
    });

    const handleDelete = (id: number) => {
        if (confirm('Вы уверены, что хотите удалить этого пользователя?')) {
            deleteMutation.mutate(id);
        }
    };

    const getRoleBadge = (role: string) => {
        const badges: Record<string, { class: string; label: string }> = {
            admin: { class: 'error', label: 'Админ' },
            marketer: { class: 'warning', label: 'Маркетолог' },
            viewer: { class: 'info', label: 'Наблюдатель' },
        };
        return badges[role] || { class: 'info', label: role };
    };

    return (
        <div className="users-page page animate-fade-in">
            <div className="page-header">
                <div>
                    <h1>Пользователи</h1>
                    <p className="text-muted">Управление пользователями системы</p>
                </div>
                <button className="btn btn-primary" onClick={() => setShowCreateModal(true)}>
                    <Plus size={18} />
                    Добавить пользователя
                </button>
            </div>

            <div className="users-table card">
                <table>
                    <thead>
                        <tr>
                            <th>Пользователь</th>
                            <th>Email</th>
                            <th>Роль</th>
                            <th>Статус</th>
                            <th></th>
                        </tr>
                    </thead>
                    <tbody>
                        {isLoading ? (
                            <tr>
                                <td colSpan={5} className="loading">Загрузка...</td>
                            </tr>
                        ) : users?.data?.length ? (
                            users.data.map((user: User) => {
                                const badge = getRoleBadge(user.role);
                                return (
                                    <tr key={user.id}>
                                        <td>
                                            <div className="user-cell">
                                                <div className="user-avatar">
                                                    {user.full_name?.charAt(0) || user.username.charAt(0)}
                                                </div>
                                                <div>
                                                    <span className="user-name">{user.full_name || user.username}</span>
                                                    <span className="user-username">@{user.username}</span>
                                                </div>
                                            </div>
                                        </td>
                                        <td>{user.email}</td>
                                        <td>
                                            <span className={`badge badge-${badge.class}`}>
                                                <Shield size={12} />
                                                {badge.label}
                                            </span>
                                        </td>
                                        <td>
                                            {user.is_active ? (
                                                <span className="status-active">
                                                    <Check size={14} />
                                                    Активен
                                                </span>
                                            ) : (
                                                <span className="status-inactive">
                                                    <X size={14} />
                                                    Отключён
                                                </span>
                                            )}
                                        </td>
                                        <td>
                                            <div className="actions-cell">
                                                <button
                                                    className="icon-btn"
                                                    title="Редактировать"
                                                    onClick={() => setEditingUser(user)}
                                                >
                                                    <Shield size={16} />
                                                </button>
                                                {currentUser?.id !== user.id && user.role !== 'admin' && (
                                                    <button
                                                        className="icon-btn"
                                                        title="Удалить"
                                                        onClick={() => handleDelete(user.id)}
                                                        disabled={deleteMutation.isPending}
                                                    >
                                                        <Trash2 size={16} />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                );
                            })
                        ) : (
                            <tr>
                                <td colSpan={5} className="empty-text">Нет пользователей</td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>

            {showCreateModal && (
                <CreateUserModal onClose={() => setShowCreateModal(false)} />
            )}

            {editingUser && (
                <EditUserModal
                    user={editingUser}
                    onClose={() => setEditingUser(null)}
                />
            )}
        </div>
    );
}

interface CreateUserModalProps {
    onClose: () => void;
}

function CreateUserModal({ onClose }: CreateUserModalProps) {
    const queryClient = useQueryClient();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [role, setRole] = useState('viewer');
    const [error, setError] = useState('');

    const createMutation = useMutation({
        mutationFn: (data: any) => usersApi.create(data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
            onClose();
        },
        onError: (err: any) => {
            const msg = err.response?.data?.detail || 'Ошибка при создании пользователя';
            setError(msg);
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        setError('');

        if (!email.endsWith('@marketing.com')) {
            setError('Разрешены только корпоративные адреса @marketing.com');
            return;
        }

        // Generate username from email + random suffix
        const username = email.split('@')[0].replace(/[^a-zA-Z0-9]/g, '') + Math.floor(1000 + Math.random() * 9000);

        createMutation.mutate({
            username: username.toLowerCase(),
            email,
            password,
            role,
            full_name: email.split('@')[0] // Optional: set initial full name to email prefix
        });
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>Добавить пользователя</h2>
                    <button className="icon-btn" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>

                {error && (
                    <div className="login-error" style={{ marginBottom: '1.5rem' }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Email</label>
                        <input
                            type="email"
                            className="form-input"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="user@marketing.com"
                            required
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Пароль</label>
                        <input
                            type="text"
                            className="form-input"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Минимум 8 символов"
                            required
                            minLength={8}
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label">Роль</label>
                        <select
                            className="form-input"
                            value={role}
                            onChange={(e) => setRole(e.target.value)}
                        >
                            <option value="viewer">Наблюдатель</option>
                            <option value="marketer">Маркетолог</option>
                            <option value="admin">Администратор</option>
                        </select>
                    </div>

                    <div className="modal-actions">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>
                            Отмена
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={createMutation.isPending}
                        >
                            {createMutation.isPending ? 'Создание...' : 'Добавить'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

interface EditUserModalProps {
    user: User;
    onClose: () => void;
}

function EditUserModal({ user, onClose }: EditUserModalProps) {
    const queryClient = useQueryClient();
    const [role, setRole] = useState(user.role);
    const [isActive, setIsActive] = useState(user.is_active);
    const [error, setError] = useState('');

    const updateMutation = useMutation({
        mutationFn: (data: any) => usersApi.update(user.id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['users'] });
            onClose();
        },
        onError: (err: any) => {
            const msg = err.response?.data?.detail || 'Ошибка при обновлении пользователя';
            setError(msg);
        }
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        updateMutation.mutate({
            role,
            is_active: isActive
        });
    };

    return (
        <div className="modal-overlay" onClick={onClose}>
            <div className="modal" onClick={(e) => e.stopPropagation()}>
                <div className="modal-header">
                    <h2>Редактировать пользователя</h2>
                    <button className="icon-btn" onClick={onClose}>
                        <X size={20} />
                    </button>
                </div>

                <div className="user-summary" style={{ marginBottom: '1.5rem', padding: '1rem', background: 'rgba(255,255,255,0.05)', borderRadius: '8px' }}>
                    <div style={{ fontWeight: '500', marginBottom: '0.25rem' }}>{user.full_name || user.username}</div>
                    <div className="text-muted" style={{ fontSize: '0.9em' }}>{user.email}</div>
                </div>

                {error && (
                    <div className="login-error" style={{ marginBottom: '1.5rem' }}>
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    <div className="form-group">
                        <label className="form-label">Роль</label>
                        <select
                            className="form-input"
                            value={role}
                            onChange={(e) => setRole(e.target.value)}
                        >
                            <option value="viewer">Наблюдатель</option>
                            <option value="marketer">Маркетолог</option>
                            <option value="admin">Администратор</option>
                        </select>
                    </div>

                    <div className="form-group">
                        <label className="form-label">Статус</label>
                        <div style={{ display: 'flex', gap: '1rem', marginTop: '0.5rem' }}>
                            <label className="radio-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                                <input
                                    type="radio"
                                    name="status"
                                    checked={isActive}
                                    onChange={() => setIsActive(true)}
                                />
                                <span>Активен</span>
                            </label>
                            <label className="radio-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
                                <input
                                    type="radio"
                                    name="status"
                                    checked={!isActive}
                                    onChange={() => setIsActive(false)}
                                />
                                <span>Заблокирован</span>
                            </label>
                        </div>
                    </div>

                    <div className="modal-actions">
                        <button type="button" className="btn btn-secondary" onClick={onClose}>
                            Отмена
                        </button>
                        <button
                            type="submit"
                            className="btn btn-primary"
                            disabled={updateMutation.isPending}
                        >
                            {updateMutation.isPending ? 'Сохранение...' : 'Сохранить'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
