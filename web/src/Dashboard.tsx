import { Link } from 'react-router-dom';
import EventCard from './pages/EventCard';
import { useAccountProfile } from './pages/EventPermissions';
import type { EventSession } from './pages/eventWrite';
import { useBookingHistory } from './pages/useBookingHistory';
import { useCatalog } from './pages/useCatalog';

export default function Dashboard(session: EventSession) {
  const { profile } = useAccountProfile();

  return (
    <main className="evently-dashboard">
      <h1>Dashboard</h1>
      {profile.status === 'ready' && (
        <div className="evently-welcome">
          <p>Welcome back, {profile.user.name}</p>
        </div>
      )}
      {profile.status === 'ready' && profile.user.role === 'customer' && <CustomerDashboard session={session} />}
    </main>
  );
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
      <section aria-labelledby="dashboard-upcoming">
        <div className="evently-dashboard-section-heading">
          <h2 id="dashboard-upcoming">Upcoming events</h2>
          <Link to="/events">View all events</Link>
        </div>
        {catalog.status === 'loading' && <p role="status" className="evently-dashboard-feedback">Loading events…</p>}
        {catalog.status === 'error' && (
          <div className="evently-dashboard-feedback">
            <p role="alert">{catalog.message}</p>
            <button className="evently-catalog-secondary" type="button" onClick={refreshEvents}>Retry events</button>
          </div>
        )}
        {catalog.status === 'ready' && (catalog.events.length === 0 ? (
          <p role="status" className="evently-dashboard-feedback">No upcoming events.</p>
        ) : (
          <ul className="evently-event-grid" aria-label="Next upcoming events">
            {catalog.events.slice(0, 3).map((event) => <EventCard event={event} headingLevel={3} key={event.id} />)}
          </ul>
        ))}
      </section>
    </>
  );
}

function resourceStatus(status: 'loading' | 'error') {
  return status === 'loading' ? 'Loading…' : 'Unavailable';
}
