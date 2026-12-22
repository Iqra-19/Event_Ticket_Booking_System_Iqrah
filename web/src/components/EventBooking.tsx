// The Book tickets panel: quantity stepper, exact estimated total, booking request and a recent-bookings preview.

import { type FormEvent, type RefObject, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import BookingRow from './BookingRow';
import TicketMark from './TicketMark';
import { bookingButton, bookingError, stepperEdge } from '../lib/bookingClasses';
import { catalogPrimary, panel } from '../lib/catalogClasses';
import { estimateBookingPrice, formatBookingPrice } from '../lib/bookingPrice';
import type { EventSession } from '../lib/eventWrite';
import { useBookingHistory } from '../hooks/useBookingHistory';
import type { CatalogEvent, CatalogState } from '../hooks/useCatalog';

// Quantity step buttons: lavender fill, violet sign, muted when a limit is reached.
const stepperButton = 'bg-[#f0eafa] text-[1.125rem] font-bold text-violet disabled:text-[#655776]';

const startFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
const MAX_TICKETS_PER_EVENT = 5;

// The catalog and the in-flight guard live in the parent page, so only one booking can run at a time across all cards.
type Props = EventSession & {
  selectedEvent: CatalogEvent;
  latestEvent: CatalogEvent | undefined;
  catalogStatus: CatalogState['status'];
  now: number;
  heading: RefObject<HTMLHeadingElement | null>;
  pending: boolean;
  beginBooking: () => boolean;
  finishBooking: () => void;
  onBooked: (eventId: string, availableSeats: number) => void;
  refreshCatalog: () => void;
  onClose: () => void;
};

/**
 * The booking form works from the latest catalog copy of the event, so availability and the start time stay current
 * while it is open. The estimate is computed locally, but the total shown after booking is the API's own.
 */
export default function EventBooking({
  selectedEvent, latestEvent, catalogStatus, now, heading, pending, beginBooking, finishBooking,
  token, onUnauthorized, onBooked, refreshCatalog, onClose,
}: Props) {
  const id = useId();
  const { history, refresh: refreshHistory } = useBookingHistory({ token, onUnauthorized });
  const [quantity, setQuantity] = useState('1');
  const [error, setError] = useState('');
  const [closedByServer, setClosedByServer] = useState(false);
  const [receipt, setReceipt] = useState<{ total: string; availableSeats: number }>();
  const event = latestEvent ?? selectedEvent;
  const tickets = Number(quantity);
  const hasStarted = Date.parse(event.startsAt) <= now;
  const canBook = Boolean(latestEvent) && !hasStarted && !closedByServer && event.availableSeats > 0;
  const validQuantity = Number.isInteger(tickets) && tickets >= 1 && tickets <= event.availableSeats;
  const availability = getAvailability(catalogStatus, latestEvent, hasStarted);
  const confirmed = history.status === 'ready'
    ? history.bookings.reduce((sum, booking) =>
      booking.eventId === event.id && booking.status === 'confirmed' ? sum + booking.tickets : sum, 0)
    : 0;
  const remaining = Math.max(0, MAX_TICKETS_PER_EVENT - confirmed);
  const exceedsLimit = canBook && validQuantity && tickets > remaining;
  const invalidQuantity = canBook && (!validQuantity || exceedsLimit);

  useEffect(() => {
    heading.current?.focus();
  }, [heading, receipt]);

  async function book(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    // The start time is checked against the real clock again at submit, in case the event began while the panel was open.
    if (!canBook || Date.parse(event.startsAt) <= Date.now() || invalidQuantity || !beginBooking()) return;
    setError('');

    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL;
      if (!baseUrl) throw new Error('Missing API base URL');
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/events/${encodeURIComponent(event.id)}/book`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ tickets }),
      });
      if (response.status === 401) {
        onUnauthorized(token);
        return;
      }
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { error?: { code?: string; message?: string } } | null;
        const code = payload?.error?.code;
        setError(payload?.error?.message ?? 'Unable to book tickets.');
        // The server is the authority: disable booking for a started or removed event and reload fresh availability.
        if (code === 'EVENT_STARTED' || code === 'EVENT_NOT_FOUND') setClosedByServer(true);
        if (code === 'INSUFFICIENT_SEATS' || code === 'EVENT_STARTED' || code === 'EVENT_NOT_FOUND') refreshCatalog();
        return;
      }
      const { booking, availableSeats } = await response.json() as {
        booking: { totalPrice: string }; availableSeats: number;
      };
      setReceipt({ total: formatBookingPrice(booking.totalPrice), availableSeats });
      onBooked(event.id, availableSeats);
      refreshHistory();
    } catch {
      setError('Unable to book tickets.');
    } finally {
      finishBooking();
    }
  }

  return (
    <div className="mb-6 grid gap-4 @[52rem]:grid-cols-2 @[52rem]:items-start" onKeyDown={(keyboard) => {
      if (keyboard.key === 'Escape' && !pending) {
        keyboard.preventDefault();
        onClose();
      }
    }}>
      <section className={`${panel} min-w-0 p-4 [overflow-wrap:anywhere]`} aria-labelledby={`${id}-title`}>
        <h2 id={`${id}-title`} tabIndex={-1} ref={heading} className="mb-[0.875rem] text-[1.25rem] font-[750]">Book tickets</h2>
        <div className="mb-[0.875rem] flex items-center gap-3 border-b border-line pb-[0.875rem] text-[0.875rem] text-muted">
          <div aria-hidden="true" className="grid size-[3.25rem] flex-none place-items-center rounded-[0.625rem] bg-tint"><TicketMark /></div>
          <div>
            <p className="text-[0.75rem] font-bold text-muted">{event.eventCode}</p>
            <p className="text-[1.0625rem] font-[750] text-ink">{event.name}</p>
            <p>{event.venue}</p>
            <time dateTime={event.startsAt}>{startFormat.format(new Date(event.startsAt))}</time>
          </div>
        </div>
        {receipt ? (
          <>
            <div role="status" className="mb-3 rounded-[0.625rem] bg-success-tint p-3 text-success [&_p:first-child]:font-[750]">
              <p>Booking confirmed. Total: {receipt.total}</p>
              <p>{seatCount(receipt.availableSeats)} available after booking.</p>
            </div>
            <button type="button" className={bookingButton} onClick={onClose}>Back to events</button>
          </>
        ) : (
          <form className="grid gap-3" onSubmit={book}>
            <p className="[&_strong]:font-[750] [&_strong]:tabular-nums [&_strong]:text-violet"><strong>{formatBookingPrice(event.ticketPrice)}</strong> per ticket</p>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-1.5">
              <label htmlFor={`${id}-quantity`} className="font-bold">Tickets</label>
              <p className="max-w-[18ch] text-end text-[0.8125rem] text-muted" aria-live="polite">
                {closedByServer ? 'Booking unavailable.' : availability}
              </p>
              <div className="col-span-full grid w-fit max-w-full grid-cols-[2.75rem_minmax(0,8rem)_2.75rem]">
                <button type="button" aria-label="Decrease tickets" className={`${stepperEdge} ${stepperButton} rounded-l-control`}
                  disabled={!canBook || pending || !validQuantity || tickets === 1}
                  onClick={() => setQuantity(String(tickets - 1))}>−</button>
                <input id={`${id}-quantity`} className={`${stepperEdge} w-full min-w-0 border-x-0 px-[0.2rem] tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none aria-[invalid=true]:border-y-[#a3274c]`} type="number" min={1} max={event.availableSeats} step={1} required
                  value={quantity} disabled={!canBook || pending}
                  aria-invalid={invalidQuantity || undefined}
                  aria-describedby={invalidQuantity ? `${id}-quantity-error` : undefined}
                  onChange={(change) => setQuantity(change.target.value)} />
                <button type="button" aria-label="Increase tickets" className={`${stepperEdge} ${stepperButton} rounded-r-control`}
                  disabled={!canBook || pending || !validQuantity || tickets === event.availableSeats}
                  onClick={() => setQuantity(String(tickets + 1))}>+</button>
              </div>
            </div>
            {exceedsLimit ? (
              <p id={`${id}-quantity-error`} role="alert" className={bookingError}>
                You can book a maximum of {MAX_TICKETS_PER_EVENT} tickets per event.{' '}
                {history.status === 'ready' && (remaining === 0 ? 'You have reached this limit.' : `You can book ${remaining} more.`)}
              </p>
            ) : invalidQuantity && (
              <p id={`${id}-quantity-error`} className={bookingError}>
                Enter a whole number from 1 to {event.availableSeats}.
              </p>
            )}
            {canBook && validQuantity && (
              <p className="rounded-[0.625rem] bg-tint p-3 font-[750] tabular-nums text-violet">Estimated total: {estimateBookingPrice(event.ticketPrice, tickets)}</p>
            )}
            {error && !exceedsLimit && <p role="alert" className={bookingError}>{error}</p>}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={!canBook || invalidQuantity || pending} className={catalogPrimary}>
                {pending ? 'Confirming…' : 'Confirm booking'}
              </button>
              <button type="button" disabled={pending} className={bookingButton} onClick={onClose}>Cancel</button>
            </div>
          </form>
        )}
        <Link to="/bookings" className="mt-[0.875rem] block w-fit text-[0.875rem] font-[650] text-violet underline underline-offset-[0.2em]">View My Bookings</Link>
      </section>
      <section className={`${panel} hidden min-w-0 p-4 [overflow-wrap:anywhere] @[52rem]:block`} aria-labelledby={`${id}-history`}>
        <h2 id={`${id}-history`} className="mb-[0.875rem] text-[1.25rem] font-[750]">My Bookings</h2>
        {history.status === 'loading' && <p role="status">Loading recent bookings…</p>}
        {history.status === 'error' && (
          <div className="grid justify-items-start gap-[0.625rem] text-danger">
            <p role="status">Unable to load recent bookings.</p>
            <button type="button" className={bookingButton} onClick={refreshHistory}>Retry history</button>
          </div>
        )}
        {history.status === 'ready' && (history.bookings.length === 0 ? (
          <p>You have no bookings yet.</p>
        ) : (
          <ul className="grid gap-3 @[52rem]:gap-0" aria-label="Recent bookings">
            {history.bookings.slice(0, 3).map((booking) => <BookingRow key={booking.id} booking={booking} compact />)}
          </ul>
        ))}
      </section>
    </div>
  );
}

function seatCount(seats: number) {
  return `${seats} ${seats === 1 ? 'seat' : 'seats'}`;
}

function getAvailability(status: CatalogState['status'], event: CatalogEvent | undefined, hasStarted: boolean) {
  if (hasStarted) return 'This event has started.';
  if (status === 'loading') return 'Checking availability…';
  if (status === 'error') return 'Availability could not be checked.';
  if (!event) return 'This event is no longer in the current results.';
  return event.availableSeats === 0 ? 'Sold out.' : `${seatCount(event.availableSeats)} available`;
}
