import { useEffect, useState } from 'react';

const maximumDelay = 2_147_483_647;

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
