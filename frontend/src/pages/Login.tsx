import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, AlertCircle } from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import './Login.css';

export default function Login() {
    const navigate = useNavigate();
    const { login, isLoading, error, clearError } = useAuthStore();

    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [isZooming, setIsZooming] = useState(false);

    const handleSubmit = async (e: FormEvent) => {
        e.preventDefault();
        clearError();

        try {
            await login(username, password);
            // Trigger animation
            setIsZooming(true);

            // Wait for animation before navigation
            setTimeout(() => {
                navigate('/');
            }, 1000);
        } catch {
            // Error is handled in store
        }
    };

    return (
        <div className={`login-page ${isZooming ? 'zooming' : ''}`}>
            {/* Moon Background */}
            <div className={`login-moon-container ${isZooming ? 'active' : ''}`}>
                <div className="moon-image" />
            </div>

            <div className={`login-container ${isZooming ? 'fade-out' : ''}`}>
                <div className="login-header">
                    <div className="login-logo">
                        <div className="logo-icon">М</div>
                    </div>
                    <h1>Marketing Autoposting</h1>
                    <p>Система автопубликации для Telegram</p>
                </div>

                <form onSubmit={handleSubmit} className="login-form">
                    {error && (
                        <div className="login-error">
                            <AlertCircle size={18} />
                            <span>Ошибка: Неверный логин или пароль</span>
                        </div>
                    )}

                    <div className="form-group">
                        <label className="form-label" htmlFor="username">Логин</label>
                        <input
                            id="username"
                            type="text"
                            className="form-input"
                            placeholder="Введите логин"
                            value={username}
                            onChange={(e) => setUsername(e.target.value)}
                            required
                            autoFocus
                        />
                    </div>

                    <div className="form-group">
                        <label className="form-label" htmlFor="password">Пароль</label>
                        <input
                            id="password"
                            type="password"
                            className="form-input"
                            placeholder="Введите пароль"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                        />
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary login-btn"
                        disabled={isLoading || isZooming}
                    >
                        {isLoading || isZooming ? (
                            <span className="animate-pulse">
                                {isZooming ? 'Вход...' : 'Проверка...'}
                            </span>
                        ) : (
                            <>
                                <LogIn size={18} />
                                Войти
                            </>
                        )}
                    </button>
                </form>
            </div>
        </div>
    );
}
