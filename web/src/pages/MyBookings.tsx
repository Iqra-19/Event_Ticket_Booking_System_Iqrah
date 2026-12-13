import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BookingRow from '../components/BookingRow';
import type { EventSession } from '../lib/eventWrite';
import { type Booking, useBookingHistory } from '../hooks/useBookingHistory';
import { useUpcomingBoundary } from '../hooks/useUpcomingBoundary';

const emptyBookings: Booking[] = [];

function canCancel(booking: Booking, now: number) {
  return booking.status === 'confirmed' && Date.parse(booking.startsAt) > now;
}

export default function MyBookings({ token, onUnauthorized }: EventSession) {
  const { history, refresh, markCancelled } = useBookingHistory({ token, onUnauthorized });
  const now = useUpcomingBoundary(history.status === 'ready' ? history.bookings : emptyBookings);
  const requests = useRef(new Set<string>());
  const [pendingBookings, setPendingBookings] = useState<string[]>([]);
  const [cancellationErrors, setCancellationErrors] = useState<Record<string, string>>({});
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const triggers = useRef(new Map<string, HTMLButtonElement>());
  const restoreFocusTo = useRef<string | null>(null);

  useEffect(() => {
    const target = restoreFocusTo.current;
    if (!target || confirmingId !== null) return;
    restoreFocusTo.current = null;
    if (target.startsWith('status:')) {
      document.getElementById(`booking-status-${target.slice(7)}`)?.focus();
    } else {
      triggers.current.get(target)?.focus();
    }
  }, [confirmingId, focusTick]);

  function dismiss(id: string) {
    restoreFocusTo.current = id;
    setConfirmingId(null);
  }

  async function cancel(booking: Booking) {
    const { id } = booking;
    if (!canCancel(booking, Date.now()) || requests.current.has(id)) return;
    setConfirmingId(null);
    requests.current.add(id);
    setPendingBookings([...requests.current]);
    setCancellationErrors((current) => ({ ...current, [id]: '' }));

    try {
      const baseUrl = import.meta.env.VITE_API_BASE_URL;
      if (!baseUrl) throw new Error('Missing API base URL');
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/bookings/${encodeURIComponent(id)}/cancel`, {
        method: 'POST', headers: { Authorization: `Bearer ${token}` },
      });
      if (response.status === 401) {
        onUnauthorized(token);
        return;
      }
      if (!response.ok) {
        const result = await response.json().catch(() => null) as { error?: { message?: unknown } } | null;
        const apiMessage = result?.error?.message;
        const message = typeof apiMessage === 'string' && apiMessage ? apiMessage : 'Unable to cancel booking.';
        setCancellationErrors((current) => ({ ...current, [id]: message }));
        return;
      }
      const { booking: updated } = await response.json() as { booking: Pick<Booking, 'id' | 'status'> };
      if (updated.id !== id || updated.status !== 'cancelled') throw new Error('Invalid cancellation response');
      markCancelled(id);
      restoreFocusTo.current = `status:${id}`;
    } catch {
      setCancellationErrors((current) => ({ ...current, [id]: 'Unable to cancel booking.' }));
    } finally {
      requests.current.delete(id);
      setPendingBookings([...requests.current]);
      if (!restoreFocusTo.current) restoreFocusTo.current = id;
      setFocusTick((tick) => tick + 1);
    }
  }

  return (
    <main className="evently-bookings">
      <h1>My Bookings</h1>
      {history.status === 'loading' && <p role="status" className="evently-booking-feedback">Loading bookings…</p>}
      {history.status === 'error' && (
        <div className="evently-booking-feedback">
          <p role="alert">Unable to load bookings.</p>
          <button type="button" className="evently-booking-button" onClick={refresh}>Retry</button>
        </div>
      )}
      {history.status === 'ready' && (history.bookings.length === 0 ? (
        <div className="evently-booking-feedback">
          <p role="status">You have no bookings yet.</p>
          <Link to="/events" className="evently-booking-button">Browse events</Link>
        </div>
      ) : (
        <ul className="evently-booking-list" aria-label="Booking history">
          {history.bookings.map((booking) => (
            <BookingRow key={booking.id} booking={booking}>
              {canCancel(booking, now) && confirmingId !== booking.id && (
                <button type="button" aria-label={`Cancel ${booking.eventName}`}
                  ref={(node) => { if (node) triggers.current.set(booking.id, node); else triggers.current.delete(booking.id); }}
                  disabled={pendingBookings.includes(booking.id)} onClick={() => setConfirmingId(booking.id)}
                  className="evently-booking-button">
                  Cancel
                </button>
              )}
              {canCancel(booking, now) && confirmingId === booking.id && (
                <div role="group" aria-label="Confirm cancellation" className="evently-booking-confirm"
                  onKeyDown={(event) => { if (event.key === 'Escape') dismiss(booking.id); }}>
                  <p>Cancel {booking.eventName} ({booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'})?</p>
                  <button type="button" autoFocus className="evently-booking-button evently-booking-danger"
                    onClick={() => void cancel(booking)}>
                    Confirm cancellation
                  </button>
                  <button type="button" className="evently-booking-button" onClick={() => dismiss(booking.id)}>
                    Keep booking
                  </button>
                </div>
              )}
              {cancellationErrors[booking.id] && (
                <p role="alert" className="evently-booking-error">{cancellationErrors[booking.id]}</p>
              )}
            </BookingRow>
          ))}
        </ul>
      ))}
    </main>
  );
}
