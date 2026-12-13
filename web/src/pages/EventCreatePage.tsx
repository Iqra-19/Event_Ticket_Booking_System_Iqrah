import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import EventAccessDenied from './EventAccessDenied';
import EventDetailsForm, { type EventDetails } from './EventDetailsForm';
import { useAccountProfile, useEventPermission } from './EventPermissions';
import { type EventSession, writeEvent } from './eventWrite';

export type CatalogNavigation = { filters?: string | null; created?: boolean };

export default function EventCreatePage(session: EventSession) {
  const permission = useEventPermission();
  const { retry } = useAccountProfile();
  const navigate = useNavigate();
  const location = useLocation();
  const { filters } = (location.state ?? {}) as CatalogNavigation;
  const [forbidden, setForbidden] = useState(false);

  function returnToCatalog(created = false) {
    navigate('/events', { replace: true, state: { filters, created } satisfies CatalogNavigation });
  }

  async function createEvent(details: EventDetails & { availableSeats?: number }) {
    const result = await writeEvent(session, {
      path: '', method: 'POST', body: details, fallback: 'Unable to save the event.',
    });
    if (result === 'saved') returnToCatalog(true);
    if (result === 'forbidden') setForbidden(true);
  }

  if (permission === 'customer' || forbidden) {
    return <EventAccessDenied filters={filters} />;
  }

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-slate-900 sm:px-6">
      <h1 className="mb-6 text-3xl font-semibold">Add event</h1>
      {permission === 'loading' && <p role="status">Checking event permissions…</p>}
      {permission === 'error' && (
        <>
          <p role="alert">Unable to verify event permissions.</p>
          <div className="mt-2 flex flex-wrap gap-4">
            <button className="underline" type="button" onClick={retry}>Retry profile</button>
            <Link className="underline" to="/events" state={{ filters } satisfies CatalogNavigation}>
              Back to events
            </Link>
          </div>
        </>
      )}
      {permission === 'admin' && (
        <EventDetailsForm onSave={createEvent} onCancel={() => returnToCatalog()} />
      )}
    </main>
  );
}
