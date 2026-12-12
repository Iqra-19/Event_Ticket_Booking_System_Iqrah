import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import EventDetailsForm, { type EventDetails } from './EventDetailsForm';
import { EventPermissionsProvider, useEventPermission } from './EventPermissions';
import { type EventSession, writeEvent } from './eventWrite';

export type CatalogNavigation = { filters?: string | null; created?: boolean };

export default function EventCreatePage(session: EventSession) {
  return (
    <EventPermissionsProvider {...session}>
      <EventCreateContent {...session} />
    </EventPermissionsProvider>
  );
}

function EventCreateContent(session: EventSession) {
  const permission = useEventPermission();
  const navigate = useNavigate();
  const location = useLocation();
  const { filters } = (location.state ?? {}) as CatalogNavigation;

  function returnToCatalog(created = false) {
    navigate('/events', { replace: true, state: { filters, created } satisfies CatalogNavigation });
  }

  async function createEvent(details: EventDetails & { availableSeats?: number }) {
    const saved = await writeEvent(session, {
      path: '', method: 'POST', body: details, fallback: 'Unable to save the event.',
    });
    if (saved) returnToCatalog(true);
  }

  if (permission === 'customer') {
    return <Navigate to="/events" replace state={{ filters } satisfies CatalogNavigation} />;
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-slate-900 sm:px-6">
      <h1 className="mb-6 text-3xl font-semibold">Add event</h1>
      {permission === 'loading' && <p role="status">Checking event permissions…</p>}
      {permission === 'error' && (
        <>
          <p role="alert">Unable to verify event permissions.</p>
          <Link className="underline" to="/events" state={{ filters } satisfies CatalogNavigation}>
            Back to events
          </Link>
        </>
      )}
      {permission === 'admin' && (
        <EventDetailsForm onSave={createEvent} onCancel={() => returnToCatalog()} />
      )}
    </main>
  );
}
