// Read-only card for one event: category artwork, identity, venue, start, price and availability.

import type { ReactNode } from 'react';
import { formatBookingPrice } from '../lib/bookingPrice';
import type { CatalogEvent } from '../hooks/useCatalog';
import { chip, panel } from '../lib/catalogClasses';
import TicketMark from './TicketMark';

const startFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Actions (such as a Book button) are passed in as children, so the same card serves discovery and the dashboard. */
export default function EventCard({ event, children, headingLevel = 2 }: {
  event: CatalogEvent;
  children?: ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  return (
    <li className={`${panel} min-w-0 [overflow-wrap:anywhere]`}>
      <div data-testid="event-artwork" className="relative isolate min-h-28 overflow-hidden rounded-t-[0.8125rem] bg-[#e5dbf8] p-[0.65rem]">
        <span className={`inline-block ${chip}`}>{event.category}</span>
        <div aria-hidden="true" className="absolute -z-[2] bottom-5 right-5">
          <TicketMark className="mx-5 mb-4 mt-[1.3rem] scale-[2.7]" />
        </div>
      </div>
      <div className="px-4 pb-4 pt-[0.875rem]">
        <p className="text-[0.75rem] font-bold text-muted">{event.eventCode}</p>
        <Heading className="mb-[0.65rem] mt-1 text-[1.125rem] font-[750] leading-tight">{event.name}</Heading>
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-[0.65rem] gap-y-1 text-[0.875rem] text-muted">
          <dt>Venue</dt><dd>{event.venue}</dd>
          <dt>Starts</dt><dd><time dateTime={event.startsAt}>{startFormat.format(new Date(event.startsAt))}</time></dd>
        </dl>
        <dl className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-[0.35rem] text-[0.875rem] tabular-nums [&_dd:first-of-type]:text-[1.125rem] [&_dd:first-of-type]:font-[750] [&_dd:first-of-type]:text-violet">
          <dt className="sr-only">Ticket price</dt><dd>{formatBookingPrice(event.ticketPrice)}</dd>
          <dt className="sr-only">Availability</dt>
          <dd className={event.availableSeats === 0 ? 'text-danger' : undefined}>
            {event.availableSeats === 0 ? 'Sold out' : `${event.availableSeats} available`}
          </dd>
        </dl>
        {children}
      </div>
    </li>
  );
}
