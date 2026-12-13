// My Bookings: the user's booking history with cancellation behind an inline confirmation.

import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import BookingRow from '../components/BookingRow';
import { bookingButton, bookingDanger, bookingError, bookingFeedback } from '../lib/bookingClasses';
import type { EventSession } from '../lib/eventWrite';
import { type Booking, useBookingHistory } from '../hooks/useBookingHistory';
import { useUpcomingBoundary } from '../hooks/useUpcomingBoundary';

const emptyBookings: Booking[] = [];

// A booking can be cancelled only while it is confirmed and its event has not started.
function canCancel(booking: Booking, now: number) {
  return booking.status === 'confirmed' && Date.parse(booking.startsAt) > now;
}

/**
 * Cancelling asks for confirmation naming the event and ticket count. The start time is checked again when the
 * request is sent, so a confirmation left open past the start does nothing. One request per booking at a time.
 */
export default function MyBookings({ token, onUnauthorized }: EventSession) {
  const { history, refresh, markCancelled } = useBookingHistory({ token, onUnauthorized });
  const now = useUpcomingBoundary(history.status === 'ready' ? history.bookings : emptyBookings);
  const requests = useRef(new Set<string>());
  const [pendingBookings, setPendingBookings] = useState<string[]>([]);
  const [cancellationErrors, setCancellationErrors] = useState<Record<string, string>>({});
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  // After a cancel request settles, focus returns to the booking: to its status chip when the cancel succeeded,
  // otherwise to its Cancel button. `focusTick` re-runs the effect below even when no other state changed.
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
    <main className="@container mx-auto max-w-[72rem] p-[clamp(1rem,3vw,2rem)]">
      <h1 className="mb-4 text-[1.75rem] font-[750] tracking-tight">My Bookings</h1>
      {history.status === 'loading' && <p role="status" className={bookingFeedback}>Loading bookings…</p>}
      {history.status === 'error' && (
        <div className={bookingFeedback}>
          <p role="alert">Unable to load bookings.</p>
          <button type="button" className={`mt-3 ${bookingButton}`} onClick={refresh}>Retry</button>
        </div>
      )}
      {history.status === 'ready' && (history.bookings.length === 0 ? (
        <div className={bookingFeedback}>
          <p role="status">You have no bookings yet.</p>
          <Link to="/events" className={`mt-3 ${bookingButton}`}>Browse events</Link>
        </div>
      ) : (
        <ul className="grid gap-3" aria-label="Booking history">
          {history.bookings.map((booking) => (
            <BookingRow key={booking.id} booking={booking}>
              {canCancel(booking, now) && confirmingId !== booking.id && (
                <button type="button" aria-label={`Cancel ${booking.eventName}`}
                  ref={(node) => { if (node) triggers.current.set(booking.id, node); else triggers.current.delete(booking.id); }}
                  disabled={pendingBookings.includes(booking.id)} onClick={() => setConfirmingId(booking.id)}
                  className={bookingButton}>
                  Cancel
                </button>
              )}
              {canCancel(booking, now) && confirmingId === booking.id && (
                <div role="group" aria-label="Confirm cancellation" className="flex basis-full flex-wrap gap-2 rounded-control border border-[#e5b3c1] bg-[#fdf3f6] p-3"
                  onKeyDown={(event) => { if (event.key === 'Escape') dismiss(booking.id); }}>
                  <p className="basis-full text-[0.875rem] font-semibold [overflow-wrap:anywhere]">Cancel {booking.eventName} ({booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'})?</p>
                  <button type="button" autoFocus className={bookingDanger}
                    onClick={() => void cancel(booking)}>
                    Confirm cancellation
                  </button>
                  <button type="button" className={bookingButton} onClick={() => dismiss(booking.id)}>
                    Keep booking
                  </button>
                </div>
              )}
              {cancellationErrors[booking.id] && (
                <p role="alert" className={`${bookingError} @[38rem]:max-w-48 @[38rem]:text-right`}>{cancellationErrors[booking.id]}</p>
              )}
            </BookingRow>
          ))}
        </ul>
      ))}
    </main>
  );
}
