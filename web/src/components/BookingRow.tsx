import type { ReactNode } from 'react';
import { formatBookingPrice } from '../lib/bookingPrice';
import type { Booking } from '../hooks/useBookingHistory';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function BookingRow({ booking, children, compact = false }: {
  booking: Booking;
  children?: ReactNode;
  compact?: boolean;
}) {
  const Heading = compact ? 'h3' : 'h2';
  return (
    <li className={compact ? 'evently-booking-row evently-booking-row-compact' : 'evently-booking-row'}>
      <div className="evently-booking-identity">
        <div className="evently-booking-icon" aria-hidden="true"><span className="evently-ticket-mark" /></div>
        <Heading>{booking.eventName}</Heading>
      </div>
      <dl className="evently-booking-details">
        {!compact && <div><dt>Venue</dt><dd>{booking.venue}</dd></div>}
        <div>
          <dt>Starts</dt>
          <dd><time dateTime={booking.startsAt}>{dateFormat.format(new Date(booking.startsAt))}</time></dd>
        </div>
        <div><dt>Tickets</dt><dd>{booking.tickets}</dd></div>
        <div><dt>Total</dt><dd className="evently-booking-total">{formatBookingPrice(booking.totalPrice)}</dd></div>
        {!compact && (
          <div>
            <dt>Booked</dt>
            <dd><time dateTime={booking.bookedAt}>{dateFormat.format(new Date(booking.bookedAt))}</time></dd>
          </div>
        )}
      </dl>
      <div className="evently-booking-actions">
        <p id={`booking-status-${booking.id}`} tabIndex={-1} className="evently-booking-status"
          data-status={booking.status} aria-live="polite">
          {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
        </p>
        {children}
      </div>
    </li>
  );
}
