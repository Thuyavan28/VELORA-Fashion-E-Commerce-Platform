jest.mock('@react-native-async-storage/async-storage', () => {
  const data = new Map<string, string>();
  return { __esModule: true, default: {
    getItem: jest.fn(async (key: string) => data.get(key) || null),
    setItem: jest.fn(async (key: string, value: string) => { data.set(key, value); }),
    removeItem: jest.fn(async (key: string) => { data.delete(key); }),
    clear: jest.fn(async () => data.clear())
  } };
});
jest.mock('../services/api', () => ({
  api: { get: jest.fn(), post: jest.fn(), patch: jest.fn() },
  requestKey: () => `key-${Math.random()}`,
  queryClient: { invalidateQueries: jest.fn(async () => {}) }
}));
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useGuestBag } from '../stores/guestBag';
import { useThemeStore } from '../stores/theme';
import { api } from '../services/api';
import { mergeGuestData } from '../services/sync';
import { writeStorage, STORAGE_KEYS } from '../storage';
beforeEach(async () => {
  await AsyncStorage.clear(); jest.clearAllMocks();
  useGuestBag.setState({ items: [], mergeKey: 'initial-key' });
  useThemeStore.setState({ mode: 'system', version: 0, ready: false, pending: false });
});
test('first launch defaults to system, manual modes persist and server login preference wins', async () => {
  await useThemeStore.getState().restore(); expect(useThemeStore.getState().mode).toBe('system');
  await useThemeStore.getState().select('dark');
  useThemeStore.setState({ mode: 'light' }); await useThemeStore.getState().restore();
  expect(useThemeStore.getState().mode).toBe('dark');
  (api.get as jest.Mock).mockResolvedValueOnce({ data: { data: { theme: 'light', version: 4 } } });
  await useThemeStore.getState().sync('buyer'); expect(useThemeStore.getState().mode).toBe('light');
  expect(useThemeStore.getState().version).toBe(4);
});
test('offline theme switching remains local and records pending server sync', async () => {
  (api.patch as jest.Mock).mockRejectedValueOnce(new Error('Offline'));
  await expect(useThemeStore.getState().select('dark', 'buyer')).rejects.toThrow('Offline');
  expect(useThemeStore.getState().mode).toBe('dark'); expect(useThemeStore.getState().pending).toBe(true);
});
test('guest bag preserves variants and saved quantities after restart', async () => {
  const item = { productId: 'p1', variantId: 'v1', quantity: 1, itemState: 'active' as const, priceSnapshot: 50000 };
  await useGuestBag.getState().add(item); await useGuestBag.getState().add(item);
  await useGuestBag.getState().add({ ...item, variantId: 'v2' });
  await useGuestBag.getState().update('v1', { itemState: 'saved' });
  useGuestBag.setState({ items: [] }); await useGuestBag.getState().restore();
  expect(useGuestBag.getState().items).toHaveLength(2);
  expect(useGuestBag.getState().items[0]).toMatchObject({ variantId: 'v1', quantity: 2, itemState: 'saved' });
});
test('failed guest synchronization retains local history and stable merge key; success clears it', async () => {
  const item = { productId: 'p1', variantId: 'v1', quantity: 1, itemState: 'active' as const, priceSnapshot: 50000 };
  await useGuestBag.getState().add(item); const stable = useGuestBag.getState().mergeKey;
  await writeStorage(STORAGE_KEYS.GUEST_HISTORY, [{ productId: 'p1', viewedAt: new Date().toISOString() }]);
  (api.post as jest.Mock).mockRejectedValueOnce(new Error('Offline'));
  await expect(mergeGuestData()).rejects.toThrow('Offline');
  expect(await AsyncStorage.getItem(STORAGE_KEYS.GUEST_HISTORY)).not.toBeNull();
  expect(useGuestBag.getState().mergeKey).toBe(stable);
  (api.post as jest.Mock).mockResolvedValue({ data: { data: { warnings: [] } } });
  await mergeGuestData();
  expect(await AsyncStorage.getItem(STORAGE_KEYS.GUEST_HISTORY)).toBeNull();
  expect(useGuestBag.getState().items).toEqual([]);
  expect(api.post).toHaveBeenLastCalledWith('/bag/merge', { items: [{ productId: 'p1', variantId: 'v1', quantity: 1, itemState: 'active' }] }, { headers: { 'Idempotency-Key': stable } });
});

test('pending theme survives a restart and is retried only for its owner', async () => {
  (api.patch as jest.Mock).mockRejectedValueOnce(new Error('Offline'));
  await expect(useThemeStore.getState().select('dark','alice')).rejects.toThrow('Offline');
  useThemeStore.setState({ pending:false, mode:'system' });
  await useThemeStore.getState().restore();
  (api.get as jest.Mock).mockResolvedValue({ data:{ data:{ theme:'light', version:3 } } });
  await useThemeStore.getState().sync('bob');
  expect(useThemeStore.getState().mode).toBe('light');
  expect(api.patch).toHaveBeenCalledTimes(1);
  (api.patch as jest.Mock).mockResolvedValueOnce({data:{data:{version:4}}});
  await useThemeStore.getState().sync('alice');
  expect(api.patch).toHaveBeenLastCalledWith('/preferences/theme',{theme:'dark',version:3});
  expect(useThemeStore.getState()).toMatchObject({pending:false,mode:'dark',version:4});
});
