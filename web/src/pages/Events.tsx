import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

type CatalogEvent = {
  id: string;
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
  availableSeats: number;
};

type CatalogState = { status: 'loading' } | { status: 'error' } | { status: 'ready'; events: CatalogEvent[] };

const startFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const priceFormat = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' });

export default function Events({ token, onUnauthorized }: { token: string; onUnauthorized: (token: string) => void }) {
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadEvents() {
      try {
        const baseUrl = import.meta.env.VITE_API_BASE_URL;
        if (!baseUrl) throw new Error('Missing API base URL');
        const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/events`, {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
          signal,
        });
        if (signal.aborted) return;
        if (response.status === 401) {
          onUnauthorized(token);
          return;
        }
        if (!response.ok) throw new Error('Unable to load the event catalog');
        const { events } = await response.json() as { events: CatalogEvent[] };
        if (!Array.isArray(events)) throw new Error('Invalid catalog response');
        if (!signal.aborted) setCatalog({ status: 'ready', events });
      } catch {
        if (!signal.aborted) setCatalog({ status: 'error' });
      }
    }

    void loadEvents();
    return () => controller.abort();
  }, [token, onUnauthorized]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 text-slate-900 sm:px-6">
      <Link to="/dashboard" className="text-sm font-medium underline underline-offset-4">Back to dashboard</Link>
      <h1 className="mb-6 mt-3 text-3xl font-semibold">Upcoming events</h1>
      {catalog.status === 'loading' && <p role="status">Loading events…</p>}
      {catalog.status === 'error' && <p role="alert">Unable to load events.</p>}
      {catalog.status === 'ready' && (catalog.events.length === 0
        ? <p>No upcoming events.</p>
        : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {catalog.events.map((event) => (
              <li key={event.id} className="rounded-lg border border-slate-300 p-5">
                <p className="mb-1 text-sm font-medium text-slate-600">{event.category}</p>
                <h2 className="mb-3 text-xl font-semibold">{event.name}</h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <dt>Event code</dt><dd className="break-all">{event.eventCode}</dd>
                  <dt>Venue</dt><dd>{event.venue}</dd>
                  <dt>Starts</dt>
                  <dd><time dateTime={event.startsAt}>{startFormat.format(new Date(event.startsAt))}</time></dd>
                  <dt>Ticket price</dt><dd>{priceFormat.format(Number(event.ticketPrice))}</dd>
                  <dt>Availability</dt>
                  <dd>{event.availableSeats === 0 ? 'Sold out' : `${event.availableSeats} available`}</dd>
                </dl>
              </li>
            ))}
          </ul>
        ))}
    </main>
  );
}
