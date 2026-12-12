import { type FormEvent, useState } from 'react';
import { estimateBookingPrice, formatBookingPrice } from './bookingPrice';
import type { EventSession } from './eventWrite';

type BookingEvent = { id: string; name: string; startsAt: string; availableSeats: number; ticketPrice: string };

type Props = EventSession & {
  event: BookingEvent;
  upcoming: boolean;
  pending: boolean;
  beginBooking: (eventId: string) => boolean;
  finishBooking: (eventId: string) => void;
  onBooked: (availableSeats: number) => void;
  onInventoryConflict: (message: string) => void;
};

export default function EventBooking({
  event, upcoming, pending, beginBooking, finishBooking, token, onUnauthorized, onBooked, onInventoryConflict,
}: Props) {
  const [open, setOpen] = useState(false);
  const [quantity, setQuantity] = useState('1');
  const [total, setTotal] = useState<string>();
  const [error, setError] = useState('');
  const canBook = upcoming && event.availableSeats > 0;
  const tickets = Number(quantity);
  const validQuantity = Number.isInteger(tickets) && tickets >= 1 && tickets <= event.availableSeats;

  async function book(formEvent: FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (!(Date.parse(event.startsAt) > Date.now()) || !validQuantity || !beginBooking(event.id)) return;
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
        const message = payload?.error?.message ?? 'Unable to book tickets.';
        if (payload?.error?.code === 'INSUFFICIENT_SEATS') {
          onInventoryConflict(message);
        } else {
          setError(message);
        }
        return;
      }
      const { booking, availableSeats } = await response.json() as {
        booking: { totalPrice: string }; availableSeats: number;
      };
      setTotal(formatBookingPrice(booking.totalPrice));
      onBooked(availableSeats);
      setOpen(false);
    } catch {
      setError('Unable to book tickets.');
    } finally {
      finishBooking(event.id);
    }
  }

  function openForm() {
    setQuantity('1');
    setTotal(undefined);
    setOpen(true);
  }

  return (
    <div className="mt-4">
      {open && canBook ? (
        <form onSubmit={book} className="space-y-3">
          <label className="grid max-w-32 gap-1 text-sm font-medium">
            Tickets
            <input
              type="number" min={1} max={event.availableSeats} step={1} required value={quantity} disabled={pending}
              onChange={(change) => setQuantity(change.target.value)}
              className="rounded border border-slate-500 px-3 py-2"
            />
          </label>
          {validQuantity && <p className="text-sm">Estimated total: {estimateBookingPrice(event.ticketPrice, tickets)}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={!validQuantity || pending}
              className="rounded bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
              Confirm booking
            </button>
            <button type="button" disabled={pending} onClick={() => setOpen(false)}
              className="rounded border border-slate-500 px-3 py-2 text-sm disabled:opacity-50">
              Cancel
            </button>
          </div>
        </form>
      ) : (
        <button type="button" aria-label={`Book ${event.name}`} disabled={!canBook || pending} onClick={openForm}
          className="rounded bg-slate-900 px-3 py-2 text-sm font-medium text-white disabled:opacity-50">
          Book
        </button>
      )}
      {total && <p role="status" className="mt-2 text-sm">Booking confirmed. Total: {total}</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-800">{error}</p>}
    </div>
  );
}
