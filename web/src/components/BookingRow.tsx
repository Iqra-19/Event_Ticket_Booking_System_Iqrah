// One booking as a labelled row: event, start, tickets, stored total and a text status, with room for actions.

import type { ReactNode } from 'react';
import { formatBookingPrice } from '../lib/bookingPrice';
import TicketMark from './TicketMark';
import type { Booking } from '../hooks/useBookingHistory';

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

// A booking row stacks on narrow containers and spreads into columns once its container is wide enough.
// The compact variant is the history preview beside the booking panel, drawn as divider-separated lines.
const rowBase = 'grid min-w-0 items-start gap-[0.875rem] [overflow-wrap:anywhere]';
const fullRow =
  'rounded-panel border border-line bg-white p-4 @[38rem]:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)_minmax(7rem,auto)] @[38rem]:items-center';
const compactRow =
  'rounded-panel border border-line bg-white p-4 @[52rem]:grid-cols-[minmax(0,1fr)_auto] @[52rem]:items-center @[52rem]:gap-x-3 @[52rem]:gap-y-2 @[52rem]:rounded-none @[52rem]:border-0 @[52rem]:px-0 @[52rem]:py-3 @[52rem]:[&+&]:border-t @[52rem]:[&+&]:border-line';
const detailsBase = 'grid gap-x-3 gap-y-[0.375rem] text-[0.875rem] tabular-nums [&_dt]:text-muted';
const detailRow = 'grid grid-cols-[3.5rem_minmax(0,1fr)] gap-[0.375rem] @[38rem]:block';

// The status is text, not only color. The total is the price paid at booking time, not the event's current price.
export default function BookingRow({ booking, children, compact = false }: {
  booking: Booking;
  children?: ReactNode;
  compact?: boolean;
}) {
  const Heading = compact ? 'h3' : 'h2';
  return (
    <li className={`${rowBase} ${compact ? compactRow : fullRow}`}>
      <div className="flex items-center gap-3">
        <div className="grid size-11 flex-none place-items-center rounded-[0.625rem] bg-tint" aria-hidden="true"><TicketMark /></div>
        <Heading className="min-w-0 text-[1.125rem] font-[750] leading-[1.3]">{booking.eventName}</Heading>
      </div>
      <dl className={`${detailsBase} ${compact ? '@[52rem]:col-span-full @[52rem]:grid-cols-[minmax(0,2fr)_auto_minmax(0,1fr)]' : '@[38rem]:grid-cols-2'}`}>
        {!compact && <div className={detailRow}><dt>Venue</dt><dd>{booking.venue}</dd></div>}
        <div className={detailRow}>
          <dt>Starts</dt>
          <dd><time dateTime={booking.startsAt}>{dateFormat.format(new Date(booking.startsAt))}</time></dd>
        </div>
        <div className={detailRow}><dt>Tickets</dt><dd>{booking.tickets}</dd></div>
        <div className={detailRow}><dt>Total</dt><dd className="font-bold @max-[20rem]:text-[0.8125rem]">{formatBookingPrice(booking.totalPrice)}</dd></div>
        {!compact && (
          <div className={detailRow}>
            <dt>Booked</dt>
            <dd><time dateTime={booking.bookedAt}>{dateFormat.format(new Date(booking.bookedAt))}</time></dd>
          </div>
        )}
      </dl>
      <div className={`flex flex-wrap items-center gap-2 @[38rem]:flex-col @[38rem]:items-end ${compact ? '@[52rem]:col-start-2 @[52rem]:row-start-1' : ''}`}>
        <p id={`booking-status-${booking.id}`} tabIndex={-1} data-status={booking.status} aria-live="polite"
          className="w-fit rounded-full bg-success-tint px-[0.65rem] py-[0.3rem] text-[0.8125rem] font-bold text-success data-[status=cancelled]:bg-danger-tint data-[status=cancelled]:text-[#8b2746]">
          {booking.status === 'confirmed' ? 'Confirmed' : 'Cancelled'}
        </p>
        {children}
      </div>
    </li>
  );
}
