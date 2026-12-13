import { create } from 'zustand';
import { api, queryClient } from '../services/api';
import { clearCredentials, setCredentials } from '../storage/credentials';
import type { User } from '../types';
interface AuthState {
  user: User | null; ready: boolean;
  restore: () => Promise<void>;
  signIn: (path: 'login' | 'register', values: { email: string; password: string; fullName?: string }) => Promise<void>;
  logout: () => Promise<void>;
}
export const useAuth = create<AuthState>((set) => ({
  user: null, ready: false,
  restore: async () => {
    try { const { data } = await api.get('/auth/me'); set({ user: data.data }); }
    catch { set({ user: null }); }
    finally { set({ ready: true }); }
  },
  signIn: async (path, values) => {
    const { data } = await api.post(`/auth/${path}`, values);
    if (data.data.accessToken) await setCredentials(data.data);
    queryClient.clear(); set({ user: data.data.user });
  },
  logout: async () => {
    await api.post('/auth/logout');
    await clearCredentials(); queryClient.clear(); set({ user: null });
  }
}));
