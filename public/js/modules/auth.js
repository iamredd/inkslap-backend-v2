import { API } from '../utils/api.js';

export const AuthModule = {
    async verifyToken() {
        try {
            const res = await API.get('/api/auth/me');
            if (res.ok) {
                return await res.json();
            }
            throw new Error('Auth failed');
        } catch (e) {
            localStorage.removeItem('inkslap_token');
            return null;
        }
    },

    async login(username, password) {
        const res = await API.post('/api/auth/login', { username, password });
        if (res.ok) {
            const data = await res.json();
            localStorage.setItem('inkslap_token', data.token);
            return data;
        }
        const error = await res.json();
        throw new Error(error.error || '登入失敗');
    },

    logout() {
        localStorage.removeItem('inkslap_token');
        window.location.reload();
    }
};
