import { api, queryClient } from './api';
import { readStorage, historySchema, STORAGE_KEYS, removeStorage } from '../storage';
import { useGuestBag } from '../stores/guestBag';
export async function mergeGuestData() {
  const records = await readStorage(STORAGE_KEYS.GUEST_HISTORY, historySchema, []);
  if (records.length) {
    await api.post('/activity/merge', { records });
    await removeStorage(STORAGE_KEYS.GUEST_HISTORY);
  }
  const bag = useGuestBag.getState();
  let warnings: { message: string }[] = [];
  if (bag.items.length) {
    const { data } = await api.post('/bag/merge', { items: bag.items.map(({ priceSnapshot: _price, ...i }) => i) }, { headers: { 'Idempotency-Key': bag.mergeKey } });
    warnings = data.data.warnings;
    await bag.clear();
  }
  await queryClient.invalidateQueries();
  return warnings;
}
