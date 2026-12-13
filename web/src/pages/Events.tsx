import { useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import CatalogFilters, { useCatalogFilters } from './CatalogFilters';
import CatalogResults from './CatalogResults';
import type { CatalogNavigation } from './EventCreatePage';
import EventBooking from './EventBooking';
import EventCard from './EventCard';
import { type CatalogEvent, useCatalog } from './useCatalog';
import type { EventSession } from './eventWrite';
import { useUpcomingBoundary } from './useUpcomingBoundary';

const emptyCatalog: CatalogEvent[] = [];

export default function Events({ token, onUnauthorized }: EventSession) {
  const { state } = useLocation();
  const { filters: initialFilters } = (state ?? {}) as CatalogNavigation;
  const { catalog, query, load, refresh, updateAvailability } = useCatalog({ token, onUnauthorized }, initialFilters);
  const filters = useCatalogFilters(query, load);
  const now = useUpcomingBoundary(catalog.status === 'ready' ? catalog.events : emptyCatalog);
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

  return (
    <main className="evently-catalog">
      <div className="evently-catalog-heading"><h1>Upcoming events</h1></div>
      {hiddenBookingTotal && <p role="status" className="mb-4">Booking confirmed. Total: {hiddenBookingTotal}</p>}
      {bookingConflict && <p role="alert" className="mb-4 text-red-800">{bookingConflict}</p>}
      <CatalogFilters filters={filters} query={query} />
      <CatalogResults catalog={catalog} filtered={Boolean(query?.size)} refresh={refresh}
        clearFilters={() => filters.clear()}>
        {catalog.status === 'ready' && (
          <ul className="evently-event-grid">
            {catalog.events.map((event) => (
              <EventCard key={event.id} event={event}>
                <EventBooking event={event} upcoming={Date.parse(event.startsAt) > now} token={token} onUnauthorized={onUnauthorized}
                  pending={pendingBookingIds.includes(event.id)} beginBooking={beginBooking} finishBooking={finishBooking}
                  total={bookingTotals[event.id]}
                  onInventoryConflict={refreshAfterBookingConflict}
                  onBooked={(availableSeats, total) => confirmBooking(event.id, availableSeats, total)}
                />
              </EventCard>
            ))}
          </ul>
        )}
      </CatalogResults>
    </main>
  );
}
