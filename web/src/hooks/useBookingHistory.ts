// Hook that loads the signed-in user's own bookings and keeps them in sync with cancellations.

import { useEffect, useRef, useState } from 'react';
import type { EventSession } from '../lib/eventWrite';

export type Booking = {
  id: string;
  eventId: string;
  eventName: string;
  venue: string;
  startsAt: string;
  tickets: number;
  totalPrice: string;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
};

type History = { status: 'loading' | 'error' } | { status: 'ready'; bookings: Booking[] };
const loading: History = { status: 'loading' };

/** Loads GET /api/bookings/me. `refresh` reloads, and `markCancelled` updates one row without refetching. */
export function useBookingHistory({ token, onUnauthorized }: EventSession) {
  const [request, setRequest] = useState(0);
  // Results are stored with the token and request number that produced them, so history from another session or an
  // older request is never shown.
  const [result, setResult] = useState<{ token: string; request: number; history: History }>();
  const activeLoad = useRef<AbortController | null>(null);
  const history = result?.token === token && result.request === request ? result.history : loading;

  function refresh() {
    activeLoad.current?.abort();
    setRequest((current) => current + 1);
  }

  function markCancelled(id: string) {
    if (activeLoad.current) {
      refresh();
      return;
    }
    setResult((current) => {
      if (current?.token !== token || current.history.status !== 'ready') {
        return current;
      }
      return {
        ...current,
        history: {
          status: 'ready',
          bookings: current.history.bookings.map((booking) =>
            booking.id === id ? { ...booking, status: 'cancelled' } : booking),
        },
      };
    });
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    activeLoad.current = controller;

    async function loadBookings() {
      try {
        const baseUrl = import.meta.env.VITE_API_BASE_URL;
        if (!baseUrl) throw new Error('Missing API base URL');
        const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/bookings/me`, {
          method: 'GET', headers: { Authorization: `Bearer ${token}` }, signal,
        });
        if (signal.aborted) return;
        if (response.status === 401) {
          onUnauthorized(token);
          return;
        }
        if (!response.ok) throw new Error('Unable to load bookings');
        const { bookings } = await response.json() as { bookings: Booking[] };
        if (!Array.isArray(bookings)) throw new Error('Invalid booking history');
        if (!signal.aborted) setResult({ token, request, history: { status: 'ready', bookings } });
      } catch {
        if (!signal.aborted) setResult({ token, request, history: { status: 'error' } });
      } finally {
        if (activeLoad.current === controller) activeLoad.current = null;
      }
    }

    void loadBookings();
    return () => {
      controller.abort();
      if (activeLoad.current === controller) activeLoad.current = null;
    };
  }, [token, onUnauthorized, request]);

  return { history, refresh, markCancelled };
}
