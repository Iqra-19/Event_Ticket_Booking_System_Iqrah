// Event discovery: filters, the event grid, and the booking panel opened from a card.

import { useLayoutEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import CatalogFilters, { useCatalogFilters } from '../components/CatalogFilters';
import CatalogResults from '../components/CatalogResults';
import type { CatalogNavigation } from '../lib/catalogNavigation';
import { catalogHeading as headingRow, catalogPage, catalogPrimary, catalogTitle, eventGrid } from '../lib/catalogClasses';
import EventBooking from '../components/EventBooking';
import EventCard from '../components/EventCard';
import { type CatalogEvent, useCatalog } from '../hooks/useCatalog';
import type { EventSession } from '../lib/eventWrite';
import { useUpcomingBoundary } from '../hooks/useUpcomingBoundary';

const emptyCatalog: CatalogEvent[] = [];

/**
 * One booking can run at a time for the whole page. Closing the booking panel returns focus to the card's Book
 * button, or to the page heading when that card is no longer available.
 */
export default function Events({ token, onUnauthorized }: EventSession) {
  const { state } = useLocation();
  const { filters: initialFilters } = (state ?? {}) as CatalogNavigation;
  const { catalog, query, load, refresh, updateAvailability } = useCatalog({ token, onUnauthorized }, initialFilters);
  const filters = useCatalogFilters(query, load);
  const now = useUpcomingBoundary(catalog.status === 'ready' ? catalog.events : emptyCatalog);
  const [selection, setSelection] = useState<CatalogEvent | null>(null);
  const inFlight = useRef(false);
  const [pending, setPending] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const bookingHeading = useRef<HTMLHeadingElement>(null);
  const catalogHeading = useRef<HTMLHeadingElement>(null);
  const latestEvent = catalog.status === 'ready' ? catalog.events.find((event) => event.id === selection?.id) : undefined;

  useLayoutEffect(() => {
    if (selection || !trigger.current) return;
    const returnTarget = trigger.current.isConnected && !trigger.current.disabled ? trigger.current : catalogHeading.current;
    trigger.current = null;
    returnTarget?.focus();
  }, [selection]);

  function openBooking(event: CatalogEvent, button: HTMLButtonElement) {
    if (inFlight.current) return;
    if (selection?.id === event.id) {
      bookingHeading.current?.focus();
      return;
    }
    trigger.current = button;
    setSelection(event);
  }

  function beginBooking() {
    if (inFlight.current) return false;
    inFlight.current = true;
    setPending(true);
    return true;
  }

  function finishBooking() {
    inFlight.current = false;
    setPending(false);
  }

  return (
    <main className={catalogPage}>
      <div className={headingRow}><h1 ref={catalogHeading} tabIndex={-1} className={catalogTitle}>Upcoming events</h1></div>
      <CatalogFilters filters={filters} query={query} />
      {selection && (
        <EventBooking key={selection.id} selectedEvent={selection} latestEvent={latestEvent} catalogStatus={catalog.status}
          now={now} heading={bookingHeading} pending={pending} beginBooking={beginBooking} finishBooking={finishBooking}
          token={token} onUnauthorized={onUnauthorized} onBooked={updateAvailability} refreshCatalog={refresh}
          onClose={() => setSelection(null)} />
      )}
      <CatalogResults catalog={catalog} filtered={Boolean(query?.size)} refresh={refresh}
        clearFilters={() => filters.clear()}>
        {catalog.status === 'ready' && (
          <ul className={eventGrid}>
            {catalog.events.map((event) => {
              const upcoming = Date.parse(event.startsAt) > now;
              return (
                <EventCard key={event.id} event={event}>
                  <div className="mt-[0.875rem] flex flex-wrap items-center gap-2">
                    {!upcoming && event.availableSeats > 0 && <p className="text-[0.875rem] text-muted">This event has started.</p>}
                    <button type="button" aria-label={`Book ${event.name}`}
                      disabled={!upcoming || event.availableSeats === 0 || pending}
                      className={catalogPrimary} onClick={(click) => openBooking(event, click.currentTarget)}>
                      Book
                    </button>
                  </div>
                </EventCard>
              );
            })}
          </ul>
        )}
      </CatalogResults>
    </main>
  );
}
