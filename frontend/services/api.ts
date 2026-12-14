import axios from 'axios';
import { Platform } from 'react-native';
import { QueryClient } from '@tanstack/react-query';
import { API_URL } from '../config/endpoints';
import { getCredentials, setCredentials } from '../storage/credentials';
export { API_URL };
export const api = axios.create({ baseURL: API_URL, timeout: 20000, withCredentials: true, headers: { 'X-Client-Platform': Platform.OS } });
export const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 30000, retry: 1 }, mutations: { retry: false } } });
let refresh: Promise<void> | null = null;
api.interceptors.request.use(async config => {
  // Cookie-based browser reads need no custom header or CORS preflight.
  // Keep the platform header on writes, including login and refresh.
  if (Platform.OS === 'web' && config.method === 'get') config.headers.delete('X-Client-Platform');
  const credentials = await getCredentials();
  if (credentials) config.headers.Authorization = `Bearer ${credentials.accessToken}`;
  return config;
});
api.interceptors.response.use(response => response, async error => {
  const config = error.config;
  if (error.response?.status === 401 && config && !config._retried && !/\/auth\/(login|register|refresh)/.test(config.url)) {
    config._retried = true;
    refresh ||= (async () => {
      const credentials = await getCredentials();
      const response = await api.post('/auth/refresh', { refreshToken: credentials?.refreshToken });
      if (response.data.data.accessToken) await setCredentials(response.data.data);
    })().finally(() => { refresh = null; });
    await refresh;
    return api(config);
  }
  return Promise.reject(error);
});
export function errorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) return error.response?.data?.error?.message || (error.code === 'ERR_NETWORK' ? 'Cannot reach the store. Check your connection and retry.' : error.message);
  return error instanceof Error ? error.message : 'Unable to complete this action.';
}
export const requestKey = () => `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
export const mutationHeaders = () => ({ headers: { 'Idempotency-Key': requestKey() } });
