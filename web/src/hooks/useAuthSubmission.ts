// Hook for the sign-in and registration forms: runs one submission at a time and exposes its pending state.

import { useRef, useState } from 'react';

export function useAuthSubmission<Values>(send: (values: Values) => Promise<void>) {
  // A ref, not state: state updates are asynchronous, so a fast double click could slip through before re-render.
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);

  async function submit(values: Values) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(true);
    try {
      await send(values);
    } finally {
      inFlight.current = false;
      setPending(false);
    }
  }

  return { pending, submit };
}
