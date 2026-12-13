import { Link } from 'react-router-dom';
import EventCard from '../components/EventCard';
import { useAccountProfile, useCanManageEvents } from '../context/EventPermissions';
import type { EventSession } from '../lib/eventWrite';
import { useBookingHistory } from '../hooks/useBookingHistory';
import { type CatalogEvent, type CatalogState, useCatalog } from '../hooks/useCatalog';

const inventoryDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export default function Dashboard(session: EventSession) {
  const { profile } = useAccountProfile();
  const canManage = useCanManageEvents();

  return (
    <main className="evently-dashboard">
      <h1>Dashboard</h1>
      {profile.status === 'ready' && (
        <div className={canManage ? 'evently-welcome evently-welcome-admin' : 'evently-welcome'}>
          <p>Welcome back, {profile.user.name}</p>
          {canManage && (
            <div className="evently-admin-shortcuts">
              <Link className="evently-catalog-primary" to="/events/manage">Manage events</Link>
              <Link className="evently-catalog-secondary" to="/events/new">Add event</Link>
            </div>
          )}
        </div>
      )}
      {canManage && <AdminDashboard session={session} />}
      {profile.status === 'ready' && profile.user.role === 'customer' && <CustomerDashboard session={session} />}
    </main>
  );
}

function AdminDashboard({ session }: { session: EventSession }) {
  const { catalog, refresh } = useCatalog(session);
  return <UpcomingPreview catalog={catalog} refresh={refresh} management />;
}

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
      <section aria-label="Dashboard counts" className="evently-dashboard-summary">
        <dl className="evently-dashboard-counts" aria-live="polite">
          {counts.map(({ label, value, status }) => (
            <div className="evently-dashboard-count" key={label} data-status={status}>
              <dt>{label}</dt>
              <dd className={typeof value === 'number' ? undefined : 'evently-dashboard-count-state'}>{value}</dd>
            </div>
          ))}
        </dl>
        {history.status === 'error' && (
          <div className="evently-dashboard-feedback">
            <p role="alert">Unable to load bookings.</p>
            <button className="evently-booking-button" type="button" onClick={refreshBookings}>Retry bookings</button>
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
    <section className="evently-dashboard-upcoming" aria-labelledby="dashboard-upcoming">
      <div className="evently-dashboard-section-heading">
        <h2 id="dashboard-upcoming">{management ? 'Upcoming inventory' : 'Upcoming events'}</h2>
        <Link to={management ? '/events/manage' : '/events'}>{management ? 'View event management' : 'View all events'}</Link>
      </div>
      {catalog.status === 'loading' && <p role="status" className="evently-dashboard-feedback">Loading events…</p>}
      {catalog.status === 'error' && (
        <div className="evently-dashboard-feedback">
          <p role="alert">{catalog.message}</p>
          <button className="evently-catalog-secondary" type="button" onClick={refresh}>Retry events</button>
        </div>
      )}
      {catalog.status === 'ready' && (preview.length === 0 ? (
        <p role="status" className="evently-dashboard-feedback">No upcoming events.</p>
      ) : management ? (
        <InventoryPreview events={preview} />
      ) : (
        <ul className="evently-event-grid" aria-label="Next upcoming events">
          {preview.map((event) => <EventCard event={event} headingLevel={3} key={event.id} />)}
        </ul>
      ))}
    </section>
  );
}

function InventoryPreview({ events }: { events: CatalogEvent[] }) {
  return (
    <ul className="evently-inventory-preview" aria-label="Upcoming event inventory">
      {events.map((event) => (
        <li key={event.id}>
          <div className="evently-inventory-event">
            <p>{event.eventCode}</p>
            <h3>{event.name}</h3>
          </div>
          <time dateTime={event.startsAt}>{inventoryDate.format(new Date(event.startsAt))}</time>
          <p className={event.availableSeats === 0 ? 'evently-inventory-seats evently-sold-out' : 'evently-inventory-seats'}>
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
