import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
export const STORAGE_KEYS = { THEME: '@app/theme', GUEST_HISTORY: '@app/guest_activity', GUEST_BAG: '@app/guest_bag', PREFERENCES: '@app/preferences' };
export async function readStorage<T>(key: string, schema: z.ZodType<T>, fallback: T): Promise<T> {
  try { const raw = await AsyncStorage.getItem(key); if (!raw) return fallback; const parsed = schema.safeParse(JSON.parse(raw)); return parsed.success ? parsed.data : fallback; }
  catch { return fallback; }
}
export async function writeStorage(key: string, value: unknown) {
  try { await AsyncStorage.setItem(key, JSON.stringify(value)); }
  catch { throw new Error('Unable to save on this device. Check available storage and retry.'); }
}
export const removeStorage = (key: string) => AsyncStorage.removeItem(key);
export const historySchema = z.array(z.object({ productId: z.string(), viewedAt: z.string().datetime() }));
export type HistoryRecord = z.infer<typeof historySchema>[number];
export function mergeHistory(records: HistoryRecord[], now = Date.now()): HistoryRecord[] {
  const unique = new Map<string, HistoryRecord>();
  for (const record of records) {
    const time = new Date(record.viewedAt).getTime();
    if (!Number.isFinite(time) || time < now - 180 * 86400000) continue;
    const valid = { ...record, viewedAt: new Date(Math.min(time, now)).toISOString() };
    if (!unique.has(record.productId) || valid.viewedAt > unique.get(record.productId)!.viewedAt) unique.set(record.productId, valid);
  }
  return [...unique.values()].sort((a, b) => b.viewedAt.localeCompare(a.viewedAt)).slice(0, 50);
}
let historyQueue = Promise.resolve();
export function recordGuestView(productId: string) {
  const work = historyQueue.catch(() => {}).then(async () => {
    const records = await readStorage(STORAGE_KEYS.GUEST_HISTORY, historySchema, []);
    await writeStorage(STORAGE_KEYS.GUEST_HISTORY, mergeHistory([...records, { productId, viewedAt: new Date().toISOString() }]));
  });
  historyQueue = work; return work;
}
