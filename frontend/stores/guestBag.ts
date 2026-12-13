import { create } from 'zustand';
import { z } from 'zod';
import { readStorage, writeStorage, removeStorage, STORAGE_KEYS } from '../storage';
import { requestKey } from '../services/api';
const itemSchema = z.object({
  productId: z.string(), variantId: z.string(), quantity: z.number().int().min(1).max(10),
  itemState: z.enum(['active', 'saved']), priceSnapshot: z.number().int()
});
const schema = z.object({ mergeKey: z.string(), items: z.array(itemSchema).max(50) });
export type GuestItem = z.infer<typeof itemSchema>;
interface GuestBagState {
  items: GuestItem[]; mergeKey: string;
  restore: () => Promise<void>; add: (item: GuestItem) => Promise<void>;
  update: (variantId: string, change: Partial<GuestItem> | null) => Promise<void>; clear: () => Promise<void>;
}
export const useGuestBag = create<GuestBagState>((set, get) => {
  const save = async (items: GuestItem[]) => {
    const value = { items, mergeKey: requestKey() };
    await writeStorage(STORAGE_KEYS.GUEST_BAG, value); set(value);
  };
  return {
    items: [], mergeKey: requestKey(),
    restore: async () => set(await readStorage(STORAGE_KEYS.GUEST_BAG, schema, { items: [], mergeKey: requestKey() })),
    add: async item => {
      const items = [...get().items]; const index = items.findIndex(i => i.variantId === item.variantId);
      if (index >= 0) {
        const quantity = items[index].quantity + item.quantity;
        if (quantity > 10) throw new Error('Maximum quantity is 10 per variant');
        items[index] = { ...item, quantity };
      } else {
        if (items.length >= 50) throw new Error('Your bag can hold up to 50 different variants');
        items.push(item);
      }
      await save(items);
    },
    update: async (variantId, change) => {
      const items = get().items.flatMap(i => i.variantId === variantId ? change ? [{ ...i, ...change }] : [] : [i]);
      await save(items);
    },
    clear: async () => { await removeStorage(STORAGE_KEYS.GUEST_BAG); set({ items: [], mergeKey: requestKey() }); }
  };
});
