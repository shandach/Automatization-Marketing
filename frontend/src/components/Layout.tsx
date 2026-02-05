import { type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
    LayoutDashboard,
    FileText,
    Megaphone,
    Radio,
    Users,
    LogOut,
    Settings,
    Bell,
    Activity,
    BarChart3
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import ThemeToggle from './ThemeToggle';
import StarryBackground from './StarryBackground';
import CometLogo from './CometLogo';
import './Layout.css';

interface LayoutProps {
    children: ReactNode;
}

const navigation = [
    { name: 'Дашборд', href: '/', icon: LayoutDashboard },
    { name: 'Публикации', href: '/posts', icon: FileText },
    { name: 'Кампании', href: '/campaigns', icon: Megaphone },
    { name: 'Аналитика', href: '/analytics', icon: BarChart3 },
    { name: 'Каналы', href: '/channels', icon: Radio },
    { name: 'Пользователи', href: '/users', icon: Users, adminOnly: true },
    { name: 'Аудит', href: '/audit', icon: Activity, adminOnly: true },
];

export default function Layout({ children }: LayoutProps) {
    const location = useLocation();
    const navigate = useNavigate();
    const { user, logout } = useAuthStore();

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    const filteredNavigation = navigation.filter(
        item => !item.adminOnly || user?.role === 'admin'
    );

    return (
        <div className="layout">
            {/* Sidebar */}
            <aside className="sidebar">
                <div className="sidebar-header">
                    <CometLogo />
                </div>

                <nav className="sidebar-nav">
                    {filteredNavigation.map((item) => {
                        const isActive = location.pathname === item.href;
                        return (
                            <Link
                                key={item.name}
                                to={item.href}
                                className={`nav-item ${isActive ? 'active' : ''}`}
                            >
                                <item.icon className="nav-icon" size={20} />
                                <span>{item.name}</span>
                            </Link>
                        );
                    })}
                </nav>

                <div className="sidebar-footer">
                    <div className="user-info">
                        <div className="user-avatar">
                            {user?.full_name?.charAt(0) || user?.username?.charAt(0) || 'U'}
                        </div>
                        <div className="user-details">
                            <span className="user-name">{user?.full_name || user?.username}</span>
                            <span className="user-role">{user?.role}</span>
                        </div>
                    </div>
                    <button className="logout-btn" onClick={handleLogout} title="Выйти">
                        <LogOut size={18} />
                    </button>
                </div>
            </aside>

            {/* Main content */}
            <div className="main-wrapper">
                <header className="header">
                    <div className="header-search">
                        <input
                            type="text"
                            placeholder="Поиск..."
                            className="form-input"
                        />
                    </div>
                    <div className="header-actions">
                        <ThemeToggle />
                        <button className="icon-btn">
                            <Bell size={20} />
                        </button>
                        <button className="icon-btn">
                            <Settings size={20} />
                        </button>
                    </div>
                </header>

                <main className="main-content" style={{ position: 'relative' }}>
                    <StarryBackground key={location.pathname} />
                    {children}
                </main>
            </div>
        </div>
    );
}
