import { create } from 'zustand';
import { z } from 'zod';
import { readStorage, writeStorage, STORAGE_KEYS } from '../storage';
import { api } from '../services/api';
import type { ThemeMode } from '../theme';
const schema = z.enum(['light', 'dark', 'system']);
interface ThemeState {
  mode: ThemeMode; ready: boolean; version: number; pending: boolean;
  restore: () => Promise<void>; sync: () => Promise<void>; select: (mode: ThemeMode, authenticated: boolean) => Promise<void>;
}
export const useThemeStore = create<ThemeState>((set, get) => ({
  mode: 'system', ready: false, version: 0, pending: false,
  restore: async () => set({ mode: await readStorage(STORAGE_KEYS.THEME, schema, 'system'), ready: true }),
  sync: async () => {
    const { data } = await api.get('/preferences');
    await writeStorage(STORAGE_KEYS.THEME, data.data.theme);
    set({ mode: data.data.theme, version: data.data.version, pending: false });
  },
  select: async (mode, authenticated) => {
    await writeStorage(STORAGE_KEYS.THEME, mode); set({ mode });
    if (!authenticated) return;
    try {
      const { data } = await api.patch('/preferences/theme', { theme: mode, version: get().version });
      set({ version: data.data.version, pending: false });
    } catch (error) { set({ pending: true }); throw error; }
  }
}));
