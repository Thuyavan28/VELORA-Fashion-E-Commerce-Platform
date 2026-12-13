import { newAlerts } from '../services/inboxAlerts';
import type { Notice } from '../types';

const notice = (id: string, category: string): Notice => ({
  _id: id, category, title: 'Update', message: 'Your update', status: 'queued',
  createdAt: '2026-12-13T10:00:0' + id + '.000Z',
});
const offer = notice('1', 'promotion');
const failed = notice('2', 'payment_failure');
const paid = notice('3', 'payment_success');
const confirmed = { ...notice('4', 'order_confirmation'), createdAt: paid.createdAt };

test('inbox history is silent, but the first new offer in an empty inbox alerts', () => {
  expect(newAlerts(undefined, [offer])).toEqual([]);
  expect(newAlerts([], [offer])).toEqual([offer]);
});
test('concurrent alerts are queued in order and refreshes do not duplicate them', () => {
  const rows = [confirmed, paid, failed, offer];
  expect(newAlerts([offer], rows)).toEqual([failed, paid, confirmed]);
  expect(newAlerts(rows, rows.map((n) => ({ ...n, status: 'in_app_only' })))).toEqual([]);
  expect(newAlerts([paid], [confirmed, paid])).toEqual([confirmed]);
});
test('read notices and older records moved back onto the page do not replay', () => {
  expect(newAlerts([failed], [{ ...paid, readAt: paid.createdAt }, failed, offer])).toEqual([]);
});
