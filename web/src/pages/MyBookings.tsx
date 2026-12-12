import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { formatBookingPrice } from './bookingPrice';
import type { EventSession } from './eventWrite';

type Booking = {
  id: string;
  eventName: string;
  venue: string;
  startsAt: string;
  tickets: number;
  totalPrice: string;
  bookedAt: string;
  status: 'confirmed' | 'cancelled';
};

type History = { status: 'loading' } | { status: 'error' } | { status: 'ready'; bookings: Booking[] };
const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function MyBookings({ token, onUnauthorized }: EventSession) {
  const [history, setHistory] = useState<History>({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    async function loadBookings() {
      try {
        const baseUrl = import.meta.env.VITE_API_BASE_URL;
        if (!baseUrl) throw new Error('Missing API base URL');
        const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/bookings/me`, {
          method: 'GET', headers: { Authorization: `Bearer ${token}` }, signal,
        });
        if (signal.aborted) return;
        if (response.status === 401) {
          onUnauthorized(token);
          return;
        }
        if (!response.ok) throw new Error('Unable to load bookings');
        const { bookings } = await response.json() as { bookings: Booking[] };
        if (!Array.isArray(bookings)) throw new Error('Invalid booking history');
        if (!signal.aborted) setHistory({ status: 'ready', bookings });
      } catch {
        if (!signal.aborted) setHistory({ status: 'error' });
      }
    }

    void loadBookings();
    return () => controller.abort();
  }, [token, onUnauthorized]);

  return (
    <main className="mx-auto max-w-4xl px-4 py-8 text-slate-900 sm:px-6">
      <nav aria-label="Booking navigation" className="flex flex-wrap gap-4 text-sm font-medium">
        <Link to="/dashboard" className="underline underline-offset-4">Back to dashboard</Link>
        <Link to="/events" className="underline underline-offset-4">Browse events</Link>
      </nav>
      <h1 className="mb-6 mt-3 text-3xl font-semibold">My Bookings</h1>
      {history.status === 'loading' && <p role="status">Loading bookings…</p>}
      {history.status === 'error' && <p role="alert">Unable to load bookings.</p>}
      {history.status === 'ready' && (history.bookings.length === 0
        ? <p role="status">You have no bookings yet.</p>
        : (
          <ul className="grid gap-4 sm:grid-cols-2">
            {history.bookings.map((booking) => (
              <li key={booking.id} className="rounded-lg border border-slate-300 p-5">
                <h2 className="mb-3 text-xl font-semibold">{booking.eventName}</h2>
                <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                  <dt>Venue</dt><dd>{booking.venue}</dd>
                  <dt>Starts</dt>
                  <dd><time dateTime={booking.startsAt}>{dateFormat.format(new Date(booking.startsAt))}</time></dd>
                  <dt>Tickets</dt><dd>{booking.tickets}</dd>
                  <dt>Total</dt><dd>{formatBookingPrice(booking.totalPrice)}</dd>
                  <dt>Booked</dt>
                  <dd><time dateTime={booking.bookedAt}>{dateFormat.format(new Date(booking.bookedAt))}</time></dd>
                  <dt>Status</dt><dd>{booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}</dd>
                </dl>
              </li>
            ))}
          </ul>
        ))}
    </main>
  );
}
