// Hook that loads the upcoming event catalog (or a filtered search of it) and keeps it in sync with bookings.

import { useEffect, useRef, useState } from 'react';
import type { EventSession } from '../lib/eventWrite';

/** An event as returned by the events API. Prices are two-decimal rupee strings. */
export type CatalogEvent = {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
};

/** The three states a screen must handle: loading, failed with a message, or ready with events. */
export type CatalogState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; events: CatalogEvent[] };

/**
 * Loads events for the signed-in user. Starting a new load aborts the previous request, so a slow earlier response
 * can never overwrite newer results. A 401 ends the session, and a 400 from search shows the API's own message.
 */
export function useCatalog({ token, onUnauthorized }: EventSession, initialFilters?: string | null) {
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' });
  const [request, setRequest] = useState(() => ({
    query: typeof initialFilters === 'string' ? new URLSearchParams(initialFilters) : null,
  }));
  const activeLoad = useRef<AbortController | null>(null);

  function load(query: URLSearchParams | null) {
    activeLoad.current?.abort();
    setCatalog({ status: 'loading' });
    setRequest({ query });
  }

  function refresh() {
    activeLoad.current?.abort();
    setCatalog({ status: 'loading' });
    setRequest((current) => ({ query: current.query }));
  }

  // Patches one event's seat count after a booking. If a load is already running, reload instead, because the
  // incoming list is newer than the local patch.
  function updateAvailability(eventId: string, availableSeats: number) {
    if (activeLoad.current) {
      refresh();
      return;
    }
    setCatalog((current) => current.status === 'ready'
      ? { status: 'ready', events: current.events.map((event) => event.id === eventId ? { ...event, availableSeats } : event) }
      : current);
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    activeLoad.current = controller;
    const failure = request.query === null ? 'Unable to load events.' : 'Unable to search events.';

    async function loadEvents() {
      try {
        const baseUrl = import.meta.env.VITE_API_BASE_URL;
        if (!baseUrl) throw new Error(failure);
        const endpoint = request.query === null ? '/api/events' : `/api/events/search?${request.query}`;
        const response = await fetch(`${baseUrl.replace(/\/+$/, '')}${endpoint}`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
          signal,
        });
        // Results of an aborted request are dropped silently, whatever they contain.
        if (signal.aborted) return;
        if (response.status === 401) {
          onUnauthorized(token);
          return;
        }
        if (request.query !== null && response.status === 400) {
          const body = await response.json().catch(() => null);
          if (body?.error?.code === 'VALIDATION_ERROR' && typeof body.error.message === 'string' && body.error.message) {
            if (!signal.aborted) setCatalog({ status: 'error', message: body.error.message });
            return;
          }
        }
        if (!response.ok) throw new Error(failure);
        const { events } = await response.json() as { events: CatalogEvent[] };
        if (!Array.isArray(events)) throw new Error(failure);
        if (!signal.aborted) setCatalog({ status: 'ready', events });
      } catch {
        if (!signal.aborted) setCatalog({ status: 'error', message: failure });
      } finally {
        if (activeLoad.current === controller) activeLoad.current = null;
      }
    }

    void loadEvents();
    return () => {
      controller.abort();
      if (activeLoad.current === controller) activeLoad.current = null;
    };
  }, [token, onUnauthorized, request]);

  return { catalog, query: request.query, load, refresh, updateAvailability };
}
