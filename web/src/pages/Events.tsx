import { useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import CatalogFilters, { useCatalogFilters } from './CatalogFilters';
import type { CatalogNavigation } from './EventCreatePage';
import EventAccessDenied from './EventAccessDenied';
import EventBooking from './EventBooking';
import EventCard from './EventCard';
import EventDetailsForm, { type EventDetails } from './EventDetailsForm';
import EventInventoryForm, { type InventoryChange } from './EventInventoryForm';
import { useCanManageEvents } from './EventPermissions';
import { type CatalogEvent, useCatalog } from './useCatalog';
import { type EventSession, writeEvent } from './eventWrite';
import { useUpcomingBoundary } from './useUpcomingBoundary';

const emptyCatalog: CatalogEvent[] = [];

type EventEditor = { mode: 'edit'; event: CatalogEvent };
type InventoryEditor = { mode: InventoryChange['mode']; event: CatalogEvent };
type EventAction = EventEditor | InventoryEditor;

export default function Events({ token, onUnauthorized }: EventSession) {
  const { state } = useLocation();
  const { filters: initialFilters, created } = (state ?? {}) as CatalogNavigation;
  const [adminAccess, setAdminAccess] = useState<'denied' | 'acknowledged' | null>(null);
  const canManageEvents = useCanManageEvents() && adminAccess === null;
  const { catalog, query, load, refresh, updateAvailability } = useCatalog({ token, onUnauthorized }, initialFilters);
  const filters = useCatalogFilters(query, load);
  const now = useUpcomingBoundary(catalog.status === 'ready' ? catalog.events : emptyCatalog);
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

  function refreshAfterBookingConflict(message: string) {
    setBookingConflict(message);
    refresh();
  }

  function confirmBooking(eventId: string, availableSeats: number, total: string) {
    setBookingTotals((current) => ({ ...current, [eventId]: total }));
    setLastBookedEvent(eventId);
    updateAvailability(eventId, availableSeats);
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
    refresh();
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

  if (adminAccess === 'denied') {
    return (
      <EventAccessDenied filters={query?.toString()} onReturn={() => setAdminAccess('acknowledged')} />
    );
  }

  return (
    <main className="evently-catalog">
      <div className="evently-catalog-heading">
        <h1>Upcoming events</h1>
        {canManageEvents && (
          <Link to="/events/new" state={{ filters: query?.toString() ?? null } satisfies CatalogNavigation}
            className="evently-catalog-primary">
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
      <CatalogFilters filters={filters} query={query} />
      {catalog.status === 'loading' && <p role="status" className="evently-catalog-feedback">Loading events…</p>}
      {catalog.status === 'error' && (
        <div className="evently-catalog-feedback">
          <p role="alert">{catalog.message}</p>
          <button className="evently-catalog-secondary" type="button" onClick={refresh}>Retry</button>
        </div>
      )}
      {catalog.status === 'ready' && (
        <>
          <div className="evently-catalog-results">
            <p role="status">{catalog.events.length} {catalog.events.length === 1 ? 'event' : 'events'} found</p>
            <p>Soonest first</p>
          </div>
          {catalog.events.length === 0 ? (
            <div className="evently-catalog-feedback">
              <p role="status">{query?.size ? 'No events match your filters.' : 'No upcoming events.'}</p>
              {Boolean(query?.size) && (
                <button className="evently-catalog-secondary" type="button" onClick={() => filters.clear()}>
                  Clear all filters
                </button>
              )}
            </div>
          ) : (
            <ul className="evently-event-grid">
              {catalog.events.map((event) => (
                <EventCard key={event.id} event={event}>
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
                </EventCard>
              ))}
            </ul>
          )}
        </>
      )}
    </main>
  );
}
