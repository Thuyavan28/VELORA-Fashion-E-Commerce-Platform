import { create } from 'zustand';
import { z } from 'zod';
import { readStorage, writeStorage, removeStorage, STORAGE_KEYS } from '../storage';
import { api } from '../services/api';
import { themeModes, type ThemeMode } from '../theme';

const schema = z.enum(themeModes);
const initialKey = STORAGE_KEYS.THEME + '/initial';
const pendingKey = (owner: string) => STORAGE_KEYS.THEME + '/pending/' + owner;
interface ThemeState {
  needsChoice: boolean;
  mode: ThemeMode; ready: boolean; version: number; pending: boolean;
  restore: () => Promise<void>;
  sync: (owner: string) => Promise<void>;
  select: (mode: ThemeMode, owner?: string) => Promise<void>;
}

// Persist local choices before sending. Serialize socket echoes and rapid taps.
let queue = Promise.resolve();
function serialize(work: () => Promise<void>) {
  queue = queue.catch(() => {}).then(work);
  return queue;
}
export const useThemeStore = create<ThemeState>((set, get) => ({
  needsChoice: false, mode: 'system', ready: false, version: 0, pending: false,
  restore: async () => {
    const saved = await readStorage(STORAGE_KEYS.THEME, schema.nullable(), null);
    set({ mode: saved ?? 'system', needsChoice: !saved, ready: true });
  },
  sync: owner => serialize(async () => {
    const key = pendingKey(owner);
    const choice = await readStorage(key, schema.nullable(), null);
    const { data: { data: current } } = await api.get('/preferences');
    let version = current.version;
    // Carry a first-run choice to a new profile once. Respect an existing profile on login.
    const initial = await readStorage(initialKey, schema.nullable(), null);
    const mode = choice ?? (version === 0 && initial ? initial : schema.parse(current.theme));
    if (initial) {
      if (version === 0 && mode !== current.theme) await writeStorage(key, mode);
      await removeStorage(initialKey);
    }
    if (mode !== current.theme) {
      set({ mode, pending: true });
      const result = await api.patch('/preferences/theme', { theme: mode, version });
      version = result.data.data.version;
    }
    await writeStorage(STORAGE_KEYS.THEME, mode);
    if (choice || initial) await removeStorage(key);
    set({ mode, version, pending: false, needsChoice: false });
  }),
  select: (mode, owner) => serialize(async () => {
    await writeStorage(STORAGE_KEYS.THEME, mode);
    if (!owner && get().needsChoice) await writeStorage(initialKey, mode);
    set({ mode, pending: !!owner, needsChoice: false });
    if (!owner) return;
    await writeStorage(pendingKey(owner), mode);
    const { data } = await api.patch('/preferences/theme', { theme: mode, version: get().version });
    await removeStorage(pendingKey(owner));
    set({ version: data.data.version, pending: false });
  }),
}));
