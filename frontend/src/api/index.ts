import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api';

export const api = axios.create({
    baseURL: API_BASE_URL,
    headers: {
        'Content-Type': 'application/json',
    },
});

// Request interceptor to add auth token
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// Response interceptor for error handling
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401 && !error.config.url?.includes('/auth/login')) {
            localStorage.removeItem('token');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Auth API
export const authApi = {
    login: (username: string, password: string) => {
        const formData = new URLSearchParams();
        formData.append('username', username);
        formData.append('password', password);
        return api.post('/auth/login', formData, {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        });
    },
    register: (data: { username: string; email: string; password: string; full_name?: string }) =>
        api.post('/auth/register', data),
    getCurrentUser: () => api.get('/users/me'),
};

// Posts API
export const postsApi = {
    getAll: (params?: { status_filter?: string; channel_id?: number; campaign_id?: number; limit?: number; offset?: number }) =>
        api.get('/posts', { params }),
    getById: (id: number) => api.get(`/posts/${id}`),
    create: (data: { content_text: string; channel_id: number; media_type?: string; media_url?: string; scheduled_at?: string; campaign_id?: number }) =>
        api.post('/posts', data),
    update: (id: number, data: Partial<{ content_text: string; media_type: string; media_url: string; scheduled_at: string; status: string }>) =>
        api.put(`/posts/${id}`, data),
    delete: (id: number) => api.delete(`/posts/${id}`),
    schedule: (id: number, scheduled_at: string) => api.post(`/posts/${id}/schedule`, { scheduled_at }),
    cancel: (id: number) => api.post(`/posts/${id}/cancel`),
    checkDuplicate: (content: string) => api.post('/posts/check-duplicate', null, { params: { content } }),
};

// Campaigns API
export const campaignsApi = {
    getAll: (params?: { status?: string; limit?: number; offset?: number }) =>
        api.get('/campaigns', { params }),
    getById: (id: number) => api.get(`/campaigns/${id}`),
    create: (data: { name: string; description?: string; start_date?: string; end_date?: string }) =>
        api.post('/campaigns', data),
    update: (id: number, data: Partial<{ name: string; description: string; status: string; start_date: string; end_date: string }>) =>
        api.put(`/campaigns/${id}`, data),
    delete: (id: number) => api.delete(`/campaigns/${id}`),
    activate: (id: number) => api.post(`/campaigns/${id}/activate`),
    pause: (id: number) => api.post(`/campaigns/${id}/pause`),
};

// Channels API
export const channelsApi = {
    getAll: () => api.get('/channels'),
    getById: (id: number) => api.get(`/channels/${id}`),
    create: (data: { telegram_id: string; name: string; description?: string; invite_link?: string }) =>
        api.post('/channels', data),
    update: (id: number, data: Partial<{ name: string; description: string; invite_link: string; is_active: boolean }>) =>
        api.put(`/channels/${id}`, data),
    delete: (id: number) => api.delete(`/channels/${id}`),
    verify: (telegram_id: string) => api.post('/channels/verify', { telegram_id }),
};

// Users API
export const usersApi = {
    getAll: () => api.get('/users'),
    getById: (id: number) => api.get(`/users/${id}`),
    create: (data: { username: string; email: string; password: string; role: string; full_name?: string }) =>
        api.post('/users', data),
    update: (id: number, data: Partial<{ username: string; email: string; full_name: string; role: string; is_active: boolean }>) =>
        api.put(`/users/${id}`, data),
    delete: (id: number) => api.delete(`/users/${id}`),
};

// Health & Stats API
export const healthApi = {
    check: () => api.get('/health'),
    getStats: () => api.get('/stats'),
};

// Analytics API
export const analyticsApi = {
    getStats: (days: number = 30) => api.get('/analytics/stats', { params: { days } }),
};

export default api;
