import { type FormEvent, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import type { CatalogNavigation } from './EventCreatePage';
import EventAccessDenied from './EventAccessDenied';
import EventBooking from './EventBooking';
import EventDetailsForm, { type EventDetails } from './EventDetailsForm';
import EventInventoryForm, { type InventoryChange } from './EventInventoryForm';
import { EventPermissionsProvider, useCanManageEvents } from './EventPermissions';
import { offsetTimestamp } from './eventDateTime';
import { type EventSession, writeEvent } from './eventWrite';
import { useUpcomingBoundary } from './useUpcomingBoundary';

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
const emptyCatalog: CatalogEvent[] = [];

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
  return offsetTimestamp(new Date(boundary.getTime() - (endOfDay ? 1 : 0)));
}

type EventEditor = { mode: 'edit'; event: CatalogEvent };
type InventoryEditor = { mode: InventoryChange['mode']; event: CatalogEvent };
type EventAction = EventEditor | InventoryEditor;

export default function Events(props: EventSession) {
  return (
    <EventPermissionsProvider {...props}>
      <EventsCatalog {...props} />
    </EventPermissionsProvider>
  );
}

function EventsCatalog({ token, onUnauthorized }: EventSession) {
  const { state } = useLocation();
  const { filters, created } = (state ?? {}) as CatalogNavigation;
  const [adminAccess, setAdminAccess] = useState<'denied' | 'acknowledged' | null>(null);
  const canManageEvents = useCanManageEvents() && adminAccess === null;
  const [catalog, setCatalog] = useState<CatalogState>({ status: 'loading' });
  const activeCatalogLoad = useRef<AbortController | null>(null);
  const now = useUpcomingBoundary(catalog.status === 'ready' ? catalog.events : emptyCatalog);
  const [request, setRequest] = useState(() => ({
    query: typeof filters === 'string' ? new URLSearchParams(filters) : null,
  }));
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(filterFields.map(({ name }) => {
      const applied = request.query?.get(name) ?? '';
      return [name, name === 'startsFrom' || name === 'startsTo' ? applied.slice(0, 10) : applied];
    })),
  );
  const [action, setAction] = useState<EventAction | null>(null);
  const [actionNotice, setActionNotice] = useState(created ? 'Event created.' : '');
  const pendingBookings = useRef(new Set<string>());
  const [pendingBookingIds, setPendingBookingIds] = useState<string[]>([]);
  const [bookingConflict, setBookingConflict] = useState('');
  const [bookingTotals, setBookingTotals] = useState<Record<string, string>>({});
  const [lastBookedEvent, setLastBookedEvent] = useState<string>();
  const hiddenBookingTotal = lastBookedEvent
    && !(catalog.status === 'ready' && catalog.events.some((event) => event.id === lastBookedEvent))
    && bookingTotals[lastBookedEvent];

  function beginBooking(eventId: string) {
    if (pendingBookings.current.has(eventId)) return false;
    pendingBookings.current.add(eventId);
    setPendingBookingIds([...pendingBookings.current]);
    setBookingConflict('');
    setBookingTotals((current) => ({ ...current, [eventId]: '' }));
    return true;
  }

  function finishBooking(eventId: string) {
    pendingBookings.current.delete(eventId);
    setPendingBookingIds([...pendingBookings.current]);
  }

  function refreshCatalog() {
    activeCatalogLoad.current?.abort();
    setCatalog({ status: 'loading' });
    setRequest((current) => ({ query: current.query }));
  }

  function refreshAfterBookingConflict(message: string) {
    setBookingConflict(message);
    refreshCatalog();
  }

  function confirmBooking(eventId: string, availableSeats: number, total: string) {
    setBookingTotals((current) => ({ ...current, [eventId]: total }));
    setLastBookedEvent(eventId);
    if (activeCatalogLoad.current) {
      refreshCatalog();
      return;
    }
    setCatalog((current) => current.status === 'ready'
      ? {
        status: 'ready',
        events: current.events.map((item) => item.id === eventId ? { ...item, availableSeats } : item),
      }
      : current);
  }

  function openAction(nextAction: EventAction) {
    setActionNotice('');
    setAction(nextAction);
  }

  async function applyEventWrite(currentAction: EventAction, notice: string, options: Parameters<typeof writeEvent>[1]) {
    const result = await writeEvent({ token, onUnauthorized }, options);
    if (result === 'forbidden') {
      setAction(null);
      setAdminAccess('denied');
    }
    if (result !== 'saved') return;
    setAction((current) => current === currentAction ? null : current);
    setActionNotice(notice);
    setCatalog({ status: 'loading' });
    setRequest((current) => ({ query: current.query }));
  }

  function saveEvent(editor: EventEditor, details: EventDetails & { availableSeats?: number }) {
    return applyEventWrite(editor, 'Event updated.', {
      path: `/${encodeURIComponent(editor.event.id)}`,
      method: 'PUT',
      body: details,
      fallback: 'Unable to save the event.',
    });
  }

  function changeInventory(editor: InventoryEditor, change: InventoryChange) {
    const path = `/${encodeURIComponent(editor.event.id)}`;
    if (change.mode === 'delete') {
      return applyEventWrite(editor, 'Event deleted.', { path, method: 'DELETE', fallback: 'Unable to delete the event.' });
    }
    return applyEventWrite(editor, 'Seats added.', {
      path: `${path}/add-seats`, method: 'POST', body: { seats: change.seats }, fallback: 'Unable to add seats.',
    });
  }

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

  function clearFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setDraft({});
    setCatalog({ status: 'loading' });
    setRequest({ query: null });
  }

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    activeCatalogLoad.current = controller;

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
      } finally {
        if (activeCatalogLoad.current === controller) activeCatalogLoad.current = null;
      }
    }

    void loadEvents();
    return () => {
      controller.abort();
      if (activeCatalogLoad.current === controller) activeCatalogLoad.current = null;
    };
  }, [token, onUnauthorized, request]);

  if (adminAccess === 'denied') {
    return (
      <EventAccessDenied filters={request.query?.toString()} onReturn={() => setAdminAccess('acknowledged')} />
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 text-slate-900 sm:px-6">
      <Link to="/dashboard" className="text-sm font-medium underline underline-offset-4">Back to dashboard</Link>
      <div className="mb-6 mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-semibold">Upcoming events</h1>
        {canManageEvents && (
          <Link to="/events/new" state={{ filters: request.query?.toString() ?? null } satisfies CatalogNavigation}
            className="rounded bg-slate-900 px-4 py-2 font-medium text-white">
            Add event
          </Link>
        )}
      </div>
      {canManageEvents && action && (
        action.mode === 'edit'
          ? (
            <EventDetailsForm
              key={action.event.id}
              event={action.event}
              onSave={(details) => saveEvent(action, details)}
              onCancel={() => setAction(null)}
            />
          )
          : (
            <EventInventoryForm
              key={`${action.mode}-${action.event.id}`}
              mode={action.mode}
              eventName={action.event.name}
              onConfirm={(change) => changeInventory(action, change)}
              onCancel={() => setAction(null)}
            />
          )
      )}
      {actionNotice && <p role="status" className="mb-4">{actionNotice}</p>}
      {hiddenBookingTotal && <p role="status" className="mb-4">Booking confirmed. Total: {hiddenBookingTotal}</p>}
      {bookingConflict && <p role="alert" className="mb-4 text-red-800">{bookingConflict}</p>}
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
                  value={draft[field.name] ?? ''}
                  onChange={(event) => setDraft({ ...draft, [field.name]: event.target.value })}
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
                <EventBooking event={event} upcoming={Date.parse(event.startsAt) > now} token={token} onUnauthorized={onUnauthorized}
                  pending={pendingBookingIds.includes(event.id)} beginBooking={beginBooking} finishBooking={finishBooking}
                  total={bookingTotals[event.id]}
                  onInventoryConflict={refreshAfterBookingConflict}
                  onBooked={(availableSeats, total) => confirmBooking(event.id, availableSeats, total)}
                />
                {canManageEvents && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" aria-label={`Edit ${event.name}`}
                      onClick={() => openAction({ mode: 'edit', event })}
                      className="rounded border border-slate-500 px-3 py-2 text-sm font-medium">
                      Edit
                    </button>
                    <button type="button" aria-label={`Add seats to ${event.name}`}
                      onClick={() => openAction({ mode: 'add-seats', event })}
                      className="rounded border border-slate-500 px-3 py-2 text-sm font-medium">
                      Add seats
                    </button>
                    <button type="button" aria-label={`Delete ${event.name}`}
                      onClick={() => openAction({ mode: 'delete', event })}
                      className="rounded border border-red-800 px-3 py-2 text-sm font-medium text-red-800">
                      Delete
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        ))}
    </main>
  );
}
