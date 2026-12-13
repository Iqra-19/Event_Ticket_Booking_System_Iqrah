import { useRef, useState } from 'react';

export function useAuthSubmission<Values>(send: (values: Values) => Promise<void>) {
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
