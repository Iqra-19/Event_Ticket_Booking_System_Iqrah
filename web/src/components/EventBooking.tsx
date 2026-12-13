import { type FormEvent, type RefObject, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import BookingRow from './BookingRow';
import { estimateBookingPrice, formatBookingPrice } from '../lib/bookingPrice';
import type { EventSession } from '../lib/eventWrite';
import { useBookingHistory } from '../hooks/useBookingHistory';
import type { CatalogEvent, CatalogState } from '../hooks/useCatalog';

const startFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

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
  const invalidQuantity = canBook && !validQuantity;

  useEffect(() => {
    heading.current?.focus();
  }, [heading, receipt]);

  async function book(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!canBook || Date.parse(event.startsAt) <= Date.now() || !validQuantity || !beginBooking()) return;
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
    <div className="evently-booking-workspace" onKeyDown={(keyboard) => {
      if (keyboard.key === 'Escape' && !pending) {
        keyboard.preventDefault();
        onClose();
      }
    }}>
      <section className="evently-ticket-panel" aria-labelledby={`${id}-title`}>
        <h2 id={`${id}-title`} tabIndex={-1} ref={heading}>Book tickets</h2>
        <div className="evently-ticket-event">
          <div aria-hidden="true" className="evently-ticket-event-art"><span className="evently-ticket-mark" /></div>
          <div>
            <p className="evently-event-code">{event.eventCode}</p>
            <p className="evently-ticket-event-name">{event.name}</p>
            <p>{event.venue}</p>
            <time dateTime={event.startsAt}>{startFormat.format(new Date(event.startsAt))}</time>
          </div>
        </div>
        {receipt ? (
          <>
            <div role="status" className="evently-ticket-confirmed">
              <p>Booking confirmed. Total: {receipt.total}</p>
              <p>{seatCount(receipt.availableSeats)} available after booking.</p>
            </div>
            <button type="button" className="evently-booking-button" onClick={onClose}>Back to events</button>
          </>
        ) : (
          <form className="evently-ticket-form" onSubmit={book}>
            <p className="evently-ticket-unit"><strong>{formatBookingPrice(event.ticketPrice)}</strong> per ticket</p>
            <div className="evently-ticket-quantity">
              <label htmlFor={`${id}-quantity`}>Tickets</label>
              <p className="evently-ticket-availability" aria-live="polite">
                {closedByServer ? 'Booking unavailable.' : availability}
              </p>
              <div className="evently-ticket-stepper">
                <button type="button" aria-label="Decrease tickets"
                  disabled={!canBook || pending || !validQuantity || tickets === 1}
                  onClick={() => setQuantity(String(tickets - 1))}>−</button>
                <input id={`${id}-quantity`} type="number" min={1} max={event.availableSeats} step={1} required
                  value={quantity} disabled={!canBook || pending}
                  aria-invalid={invalidQuantity || undefined}
                  aria-describedby={invalidQuantity ? `${id}-quantity-error` : undefined}
                  onChange={(change) => setQuantity(change.target.value)} />
                <button type="button" aria-label="Increase tickets"
                  disabled={!canBook || pending || !validQuantity || tickets === event.availableSeats}
                  onClick={() => setQuantity(String(tickets + 1))}>+</button>
              </div>
            </div>
            {invalidQuantity && (
              <p id={`${id}-quantity-error`} className="evently-booking-error">
                Enter a whole number from 1 to {event.availableSeats}.
              </p>
            )}
            {canBook && validQuantity && (
              <p className="evently-ticket-estimate">Estimated total: {estimateBookingPrice(event.ticketPrice, tickets)}</p>
            )}
            {error && <p role="alert" className="evently-booking-error">{error}</p>}
            <div className="evently-ticket-actions">
              <button type="submit" disabled={!canBook || !validQuantity || pending} className="evently-catalog-primary">
                {pending ? 'Confirming…' : 'Confirm booking'}
              </button>
              <button type="button" disabled={pending} className="evently-booking-button" onClick={onClose}>Cancel</button>
            </div>
          </form>
        )}
        <Link to="/bookings" className="evently-ticket-history-link">View My Bookings</Link>
      </section>
      <section className="evently-ticket-preview" aria-labelledby={`${id}-history`}>
        <h2 id={`${id}-history`}>My Bookings</h2>
        {history.status === 'loading' && <p role="status">Loading recent bookings…</p>}
        {history.status === 'error' && (
          <div className="evently-ticket-preview-error">
            <p role="status">Unable to load recent bookings.</p>
            <button type="button" className="evently-booking-button" onClick={refreshHistory}>Retry history</button>
          </div>
        )}
        {history.status === 'ready' && (history.bookings.length === 0 ? (
          <p>You have no bookings yet.</p>
        ) : (
          <ul className="evently-booking-list" aria-label="Recent bookings">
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
