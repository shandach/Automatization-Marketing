import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { authApi } from '../api';

interface User {
    id: number;
    username: string;
    email: string;
    full_name: string | null;
    role: 'admin' | 'marketer' | 'viewer';
    is_active: boolean;
}

interface AuthState {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
    error: string | null;

    login: (username: string, password: string) => Promise<void>;
    logout: () => void;
    fetchUser: () => Promise<void>;
    clearError: () => void;
}

export const useAuthStore = create<AuthState>()(
    persist(
        (set, get) => ({
            user: null,
            token: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,

            login: async (username: string, password: string) => {
                set({ isLoading: true, error: null });
                try {
                    const response = await authApi.login(username, password);
                    const { access_token } = response.data;

                    localStorage.setItem('token', access_token);
                    set({ token: access_token, isAuthenticated: true });

                    await get().fetchUser();
                } catch (error: unknown) {
                    const errorMessage = error instanceof Error
                        ? error.message
                        : 'Login failed';
                    set({ error: errorMessage, isLoading: false });
                    throw error;
                }
            },

            logout: () => {
                localStorage.removeItem('token');
                set({ user: null, token: null, isAuthenticated: false });
            },

            fetchUser: async () => {
                try {
                    const response = await authApi.getCurrentUser();
                    set({ user: response.data, isLoading: false });
                } catch {
                    set({ isLoading: false });
                    get().logout();
                }
            },

            clearError: () => set({ error: null }),
        }),
        {
            name: 'auth-storage',
            partialize: (state) => ({ token: state.token, isAuthenticated: state.isAuthenticated }),
        }
    )
);
