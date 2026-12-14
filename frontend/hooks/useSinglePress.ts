import { useRef, useState } from 'react';

// A ref closes the gap before React renders disabled. Keep the lock for
// the whole request, with a short minimum for navigation and fast actions.
export function useSinglePress<Args extends unknown[]>(
  action: ((...args: Args) => unknown) | null | undefined,
  disabled?: boolean | null,
) {
  const lock = useRef(false);
  const [busy, setBusy] = useState(false);
  const press = async (...args: Args) => {
    if (disabled || !action || lock.current) return;
    lock.current = true;
    setBusy(true);
    const minimum = new Promise<void>(resolve => setTimeout(resolve, 500));
    try {
      await action(...args);
    } finally {
      await minimum;
      lock.current = false;
      setBusy(false);
    }
  };
  return { press, blocked: !!disabled || busy, busy };
}
