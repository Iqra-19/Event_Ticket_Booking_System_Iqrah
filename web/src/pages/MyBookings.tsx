import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BookingRow from './BookingRow';
import type { EventSession } from './eventWrite';
import { type Booking, useBookingHistory } from './useBookingHistory';
import { useUpcomingBoundary } from './useUpcomingBoundary';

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

  async function cancel(booking: Booking) {
    const { id } = booking;
    if (!canCancel(booking, Date.now()) || requests.current.has(id)) return;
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
    } catch {
      setCancellationErrors((current) => ({ ...current, [id]: 'Unable to cancel booking.' }));
    } finally {
      requests.current.delete(id);
      setPendingBookings([...requests.current]);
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
              {canCancel(booking, now) && (
                <button type="button" aria-label={`Cancel ${booking.eventName}`}
                  disabled={pendingBookings.includes(booking.id)} onClick={() => void cancel(booking)}
                  className="evently-booking-button">
                  Cancel
                </button>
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
