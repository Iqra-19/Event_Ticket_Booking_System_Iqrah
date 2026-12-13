import type { ReactNode } from 'react';
import { formatBookingPrice } from '../lib/bookingPrice';
import type { CatalogEvent } from '../hooks/useCatalog';

const startFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function EventCard({ event, children, headingLevel = 2 }: {
  event: CatalogEvent;
  children?: ReactNode;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 3 ? 'h3' : 'h2';
  return (
    <li className="evently-event-card">
      <div className="evently-event-artwork">
        <span>{event.category}</span>
        <div aria-hidden="true" className="evently-event-artwork-mark">
          <span className="evently-ticket-mark" />
        </div>
      </div>
      <div className="evently-event-content">
        <p className="evently-event-code">{event.eventCode}</p>
        <Heading>{event.name}</Heading>
        <dl className="evently-event-details">
          <dt>Venue</dt><dd>{event.venue}</dd>
          <dt>Starts</dt><dd><time dateTime={event.startsAt}>{startFormat.format(new Date(event.startsAt))}</time></dd>
        </dl>
        <dl className="evently-event-price">
          <dt className="sr-only">Ticket price</dt><dd>{formatBookingPrice(event.ticketPrice)}</dd>
          <dt className="sr-only">Availability</dt>
          <dd className={event.availableSeats === 0 ? 'evently-sold-out' : undefined}>
            {event.availableSeats === 0 ? 'Sold out' : `${event.availableSeats} available`}
          </dd>
        </dl>
        {children}
      </div>
    </li>
  );
}
