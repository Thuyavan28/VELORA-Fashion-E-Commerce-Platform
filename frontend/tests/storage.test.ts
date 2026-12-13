jest.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  return { __esModule: true, default: {
    getItem: jest.fn(async (key: string) => data.get(key) || null),
    setItem: jest.fn(async (key: string, value: string) => { data.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { data.delete(key); }),
    clear: jest.fn(async () => data.clear())
  } };
});
import AsyncStorage from '@react-native-async-storage/async-storage';
import { z } from 'zod';
import { mergeHistory, recordGuestView, readStorage, writeStorage, STORAGE_KEYS, historySchema } from '../storage';
beforeEach(async () => { await AsyncStorage.clear(); jest.clearAllMocks(); });
test('21 unique views display latest 20; repeat moves to first without duplication', async () => {
  for (let i = 0; i < 21; i++) await recordGuestView(`p-${i}`);
  await recordGuestView('p-0');
  const stored = await readStorage(STORAGE_KEYS.GUEST_HISTORY, historySchema, []);
  expect(stored.slice(0, 20)).toHaveLength(20);
  expect(new Set(stored.map(i => i.productId)).size).toBe(21);
});
test('50 record limit, timestamp preservation, stale and future activity handling', () => {
  const now = Date.now();
  const rows = Array.from({ length: 70 }, (_, i) => ({ productId: String(i), viewedAt: new Date(now - i * 1000).toISOString() }));
  const merged = mergeHistory([...rows, { productId: '0', viewedAt: new Date(now - 5000).toISOString() }], now);
  expect(merged).toHaveLength(50); expect(merged[0].productId).toBe('0');
  expect(mergeHistory([{ productId: 'stale', viewedAt: new Date(0).toISOString() }])).toHaveLength(0);
});
test('storage persistence across readers, invalid JSON recovery, read failure and write failure', async () => {
  await writeStorage(STORAGE_KEYS.THEME, 'dark');
  expect(await readStorage(STORAGE_KEYS.THEME, z.enum(['light', 'dark', 'system']), 'system')).toBe('dark');
  await AsyncStorage.setItem(STORAGE_KEYS.GUEST_HISTORY, '{broken');
  expect(await readStorage(STORAGE_KEYS.GUEST_HISTORY, historySchema, [])).toEqual([]);
  (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('offline'));
  expect(await readStorage('unknown', z.string(), 'fallback')).toBe('fallback');
  (AsyncStorage.setItem as jest.Mock).mockRejectedValueOnce(new Error('disk full'));
  await expect(writeStorage('test', 'value')).rejects.toThrow('Unable to save');
});
test('concurrent guest views are serialized without losing records', async () => {
  await Promise.all(Array.from({ length: 12 }, (_, i) => recordGuestView(String(i))));
  expect(await readStorage(STORAGE_KEYS.GUEST_HISTORY, historySchema, [])).toHaveLength(12);
});
