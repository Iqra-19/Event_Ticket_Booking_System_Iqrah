import { type FormEvent, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EventPermissionsProvider } from './EventPermissions';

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

const filterFields = [
  { name: 'name', label: 'Event name' },
  { name: 'venue', label: 'Venue' },
  { name: 'category', label: 'Category' },
  { name: 'startsFrom', label: 'Start date', type: 'date' },
  { name: 'startsTo', label: 'End date', type: 'date' },
  { name: 'minPrice', label: 'Minimum price (INR)', inputMode: 'decimal' },
  { name: 'maxPrice', label: 'Maximum price (INR)', inputMode: 'decimal' },
] as const;

function localDateBoundary(value: string, endOfDay: boolean) {
  const [year, month, day] = value.split('-').map(Number);
  const boundary = new Date(0);
  boundary.setHours(0, 0, 0, 0);
  boundary.setFullYear(year, month - 1, day + (endOfDay ? 1 : 0));
  const instant = new Date(boundary.getTime() - (endOfDay ? 1 : 0));
  const offset = -instant.getTimezoneOffset();
  const localTime = new Date(instant.getTime() + offset * 60_000).toISOString().slice(0, -1);
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
  return `${localTime}${offset < 0 ? '-' : '+'}${hours}:${minutes}`;
}

type EventsProps = { token: string; onUnauthorized: (token: string) => void };

export default function Events(props: EventsProps) {
  return (
    <EventPermissionsProvider {...props}>
      <EventsCatalog {...props} />
    </EventPermissionsProvider>
  );
}

function EventsCatalog({ token, onUnauthorized }: EventsProps) {
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' });
  const [request, setRequest] = useState<{ query: URLSearchParams | null }>({ query: null });

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const query = new URLSearchParams();
    for (const field of filterFields) {
      const value = fields.get(field.name);
      if (typeof value !== 'string' || !value.trim()) continue;
      const isDate = field.name === 'startsFrom' || field.name === 'startsTo';
      query.set(field.name, isDate ? localDateBoundary(value, field.name === 'startsTo') : value.trim());
    }
    setCatalog({ status: 'loading' });
    setRequest({ query });
  }

  function clearFilters() {
    setCatalog({ status: 'loading' });
    setRequest({ query: null });
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadEvents() {
      try {
        const baseUrl = import.meta.env.VITE_API_BASE_URL;
        if (!baseUrl) throw new Error('Missing API base URL');
        const endpoint = request.query === null ? '/api/events' : `/api/events/search?${request.query}`;
        const response = await fetch(`${baseUrl.replace(/\/+$/, '')}${endpoint}`, {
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
  }, [token, onUnauthorized, request]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 text-slate-900 sm:px-6">
      <Link to="/dashboard" className="text-sm font-medium underline underline-offset-4">Back to dashboard</Link>
      <h1 className="mb-6 mt-3 text-3xl font-semibold">Upcoming events</h1>
      <form onSubmit={applyFilters} onReset={clearFilters} className="mb-6 rounded-lg border border-slate-300 p-4">
        <fieldset>
          <legend className="mb-3 font-semibold">Filter events</legend>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filterFields.map((field) => (
              <label key={field.name} className="grid min-w-0 gap-1 text-sm font-medium">
                {field.label}
                <input
                  name={field.name}
                  type={'type' in field ? field.type : 'text'}
                  inputMode={'inputMode' in field ? field.inputMode : undefined}
                  className="w-full rounded border border-slate-500 px-3 py-2 font-normal"
                />
              </label>
            ))}
          </div>
        </fieldset>
        <div className="mt-4 flex flex-wrap gap-3">
          <button type="submit" className="rounded bg-slate-900 px-4 py-2 font-medium text-white">Apply filters</button>
          <button type="reset" className="rounded border border-slate-500 px-4 py-2">Clear filters</button>
        </div>
      </form>
      {catalog.status === 'loading' && <p role="status">Loading events…</p>}
      {catalog.status === 'error' && (
        <p role="alert">{request.query === null ? 'Unable to load events.' : 'Unable to search events.'}</p>
      )}
      {catalog.status === 'ready' && (catalog.events.length === 0
        ? <p role="status">{request.query?.size ? 'No events match your filters.' : 'No upcoming events.'}</p>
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
