import type { Notice } from '../types';

// The first page is newest first. Its first load is history, not a burst of alerts.
// A socket event, a foreground push and a payment refresh can all fetch the same row.
export function newAlerts(previous: Notice[] | undefined, current: Notice[]) {
  if (!previous) return [];
  const seen = new Set(previous.map((n) => n._id));
  const newest = previous[0]?.createdAt;
  return current
    .filter((n) => !n.readAt && !seen.has(n._id) && (!newest || n.createdAt >= newest))
    .reverse();
}
