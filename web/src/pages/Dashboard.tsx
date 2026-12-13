// Dashboard: a welcome band, then customer counts and upcoming events, or admin shortcuts and an inventory preview.

import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import { useAccountProfile, useCanManageEvents } from '../context/EventPermissions';
import type { EventSession } from '../lib/eventWrite';
import { bookingButton } from '../lib/bookingClasses';
import { catalogPrimary, catalogSecondary, eventGrid, panel } from '../lib/catalogClasses';
import { useBookingHistory } from '../hooks/useBookingHistory';
import { type CatalogEvent, type CatalogState, useCatalog } from '../hooks/useCatalog';

// Shared look for the welcome band and for inline load and error messages on the dashboard.
const welcome = 'rounded-panel border border-line bg-[#e8e0f9] p-5 text-[1.2rem] font-bold [overflow-wrap:anywhere]';
const dashboardFeedback =
  'flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-white p-[0.875rem] [&_[role=alert]]:text-danger';

// Count values use the status color; a loading or unavailable placeholder is smaller and muted.
function countValueClass(value: number | string, status?: string) {
  if (typeof value !== 'number') return 'text-[0.875rem] text-muted';
  const color = status === 'confirmed' ? 'text-success' : status === 'cancelled' ? 'text-[#8b2746]' : 'text-violet';
  return `text-[1.5rem] ${color}`;
}

const inventoryDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function Dashboard(session: EventSession) {
  const { profile } = useAccountProfile();
  const canManage = useCanManageEvents();

  return (
    <main className="@container mx-auto max-w-[84rem] px-4 py-6 md:p-8">
      <h1 className="mb-4 text-[1.5rem] font-[750] tracking-tight">Dashboard</h1>
      {profile.status === 'ready' && (
        <div className={`${welcome} ${canManage ? 'flex flex-wrap items-center justify-between gap-x-5 gap-y-[0.875rem]' : ''}`}>
          <p>Welcome back, {profile.user.name}</p>
          {canManage && (
            <div className="flex flex-wrap items-center gap-2">
              <Link className={`inline-flex items-center ${catalogPrimary}`} to="/events/manage">Manage events</Link>
              <Link className={`inline-flex items-center ${catalogSecondary}`} to="/events/new">Add event</Link>
            </div>
          )}
        </div>
      )}
      {canManage && <AdminDashboard session={session} />}
      {profile.status === 'ready' && profile.user.role === 'customer' && <CustomerDashboard session={session} />}
    </main>
  );
}

// Admin preview: the next three events with their live available seats.
function AdminDashboard({ session }: { session: EventSession }) {
  const { catalog, refresh } = useCatalog(session);
  return <UpcomingPreview catalog={catalog} refresh={refresh} management />;
}

// Customer counts come from the personal booking history and the catalog. A failed source shows "Unavailable"
// for its own counts only, so the rest of the page keeps working.
function CustomerDashboard({ session }: { session: EventSession }) {
  const { catalog, refresh: refreshEvents } = useCatalog(session);
  const { history, refresh: refreshBookings } = useBookingHistory(session);
  const bookingTotal = history.status === 'ready' ? history.bookings.length : resourceStatus(history.status);
  const confirmed = history.status === 'ready'
    ? history.bookings.filter((booking) => booking.status === 'confirmed').length
    : bookingTotal;
  const cancelled = history.status === 'ready'
    ? history.bookings.filter((booking) => booking.status === 'cancelled').length
    : bookingTotal;
  const counts = [
    { label: 'Upcoming events', value: catalog.status === 'ready' ? catalog.events.length : resourceStatus(catalog.status) },
    { label: 'My bookings', value: bookingTotal },
    { label: 'Confirmed', value: confirmed, status: 'confirmed' },
    { label: 'Cancelled', value: cancelled, status: 'cancelled' },
  ];

  return (
    <>
      <section aria-label="Dashboard counts" className="mb-6 mt-4">
        <dl className="grid grid-cols-2 gap-3 @[34rem]:grid-cols-4" aria-live="polite">
          {counts.map(({ label, value, status }) => (
            <div className="flex min-w-0 flex-col-reverse justify-end gap-[0.15rem] rounded-card border border-line bg-white p-3"
              key={label} data-status={status}>
              <dt className="text-[0.875rem] text-muted">{label}</dt>
              <dd className={`font-[750] leading-[1.25] tabular-nums [overflow-wrap:anywhere] ${countValueClass(value, status)}`}>{value}</dd>
            </div>
          ))}
        </dl>
        {history.status === 'error' && (
          <div className={`mt-3 ${dashboardFeedback}`}>
            <p role="alert">Unable to load bookings.</p>
            <button className={bookingButton} type="button" onClick={refreshBookings}>Retry bookings</button>
          </div>
        )}
      </section>
      <UpcomingPreview catalog={catalog} refresh={refreshEvents} />
    </>
  );
}

function UpcomingPreview({ catalog, refresh, management = false }: {
  catalog: CatalogState;
  refresh: () => void;
  management?: boolean;
}) {
  const preview = catalog.status === 'ready' ? catalog.events.slice(0, 3) : [];
  return (
    <section className={management ? 'mt-6' : undefined} aria-labelledby="dashboard-upcoming">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
        <h2 id="dashboard-upcoming" className="text-[1.25rem] font-[750]">{management ? 'Upcoming inventory' : 'Upcoming events'}</h2>
        <Link className="text-[0.875rem] font-bold text-violet underline underline-offset-[0.2em]" to={management ? '/events/manage' : '/events'}>{management ? 'View event management' : 'View all events'}</Link>
      </div>
      {catalog.status === 'loading' && <p role="status" className={dashboardFeedback}>Loading events…</p>}
      {catalog.status === 'error' && (
        <div className={dashboardFeedback}>
          <p role="alert">{catalog.message}</p>
          <button className={catalogSecondary} type="button" onClick={refresh}>Retry events</button>
        </div>
      )}
      {catalog.status === 'ready' && (preview.length === 0 ? (
        <p role="status" className={dashboardFeedback}>No upcoming events.</p>
      ) : management ? (
        <InventoryPreview events={preview} />
      ) : (
        <ul className={eventGrid} aria-label="Next upcoming events">
          {preview.map((event) => <EventCard event={event} headingLevel={3} key={event.id} />)}
        </ul>
      ))}
    </section>
  );
}

function InventoryPreview({ events }: { events: CatalogEvent[] }) {
  return (
    <ul className={`${panel} overflow-hidden`} aria-label="Upcoming event inventory">
      {events.map((event) => (
        <li key={event.id}
          className="grid items-center gap-1.5 px-4 py-[0.875rem] text-[0.875rem] text-muted [overflow-wrap:anywhere] not-first:border-t not-first:border-line @[36rem]:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)] @[36rem]:gap-[0.875rem]">
          <div>
            <p className="text-[0.75rem] font-[650]">{event.eventCode}</p>
            <h3 className="text-[1rem] font-[750] text-ink">{event.name}</h3>
          </div>
          <time dateTime={event.startsAt}>{inventoryDate.format(new Date(event.startsAt))}</time>
          <p className={`font-[650] tabular-nums @[36rem]:text-end ${event.availableSeats === 0 ? 'text-danger' : ''}`}>
            {event.availableSeats === 0 ? 'Sold out'
              : `${event.availableSeats} ${event.availableSeats === 1 ? 'seat' : 'seats'} available`}
          </p>
        </li>
      ))}
    </ul>
  );
}

function resourceStatus(status: 'loading' | 'error') {
  return status === 'loading' ? 'Loading…' : 'Unavailable';
}
