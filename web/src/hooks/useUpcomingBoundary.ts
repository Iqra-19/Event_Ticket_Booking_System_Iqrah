// Hook that returns the current time and refreshes it exactly when the next event starts, with no polling.

import { useEffect, useState } from 'react';

// setTimeout stores its delay as a signed 32-bit number, so anything longer would fire immediately.
// Longer waits are broken into several timers.
const maximumDelay = 2_147_483_647;

/**
 * Screens use the returned time to decide whether an event can still be booked or cancelled. Re-rendering at each
 * start moment flips those buttons on time, so users do not need to reload the page.
 */
export function useUpcomingBoundary(events: readonly { startsAt: string }[]): number {
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    let timer: number | undefined;
    function scheduleBoundary() {
      const current = Date.now();
      setNow(current);
      let next = Infinity;
      for (const event of events) {
        const startsAt = Date.parse(event.startsAt);
        if (startsAt > current) next = Math.min(next, startsAt);
      }
      if (Number.isFinite(next)) {
        timer = window.setTimeout(scheduleBoundary, Math.min(next - current, maximumDelay));
      }
    }
    scheduleBoundary();
    return () => window.clearTimeout(timer);
  }, [events]);

  return now;
}
