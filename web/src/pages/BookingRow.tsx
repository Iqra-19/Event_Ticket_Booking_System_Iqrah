import type { ReactNode } from 'react';
import { formatBookingPrice } from './bookingPrice';
import type { Booking } from './useBookingHistory';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function BookingRow({ booking, children }: { booking: Booking; children?: ReactNode }) {
  return (
    <li className="evently-booking-row">
      <div className="evently-booking-identity">
        <div className="evently-booking-icon" aria-hidden="true"><span className="evently-ticket-mark" /></div>
        <h2>{booking.eventName}</h2>
      </div>
      <dl className="evently-booking-details">
        <div><dt>Venue</dt><dd>{booking.venue}</dd></div>
        <div>
          <dt>Starts</dt>
          <dd><time dateTime={booking.startsAt}>{dateFormat.format(new Date(booking.startsAt))}</time></dd>
        </div>
        <div><dt>Tickets</dt><dd>{booking.tickets}</dd></div>
        <div><dt>Total</dt><dd className="evently-booking-total">{formatBookingPrice(booking.totalPrice)}</dd></div>
        <div>
          <dt>Booked</dt>
          <dd><time dateTime={booking.bookedAt}>{dateFormat.format(new Date(booking.bookedAt))}</time></dd>
        </div>
      </dl>
      <div className="evently-booking-actions">
        <p className="evently-booking-status" data-status={booking.status} aria-live="polite">
          {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
        </p>
        {children}
      </div>
    </li>
  );
}
