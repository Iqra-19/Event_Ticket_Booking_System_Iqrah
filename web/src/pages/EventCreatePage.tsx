import { useLocation, useNavigate } from 'react-router-dom';
import EventAdminGate from './EventAdminGate';
import EventDetailsForm, { type EventDetails } from './EventDetailsForm';
import { useAccountProfile } from './EventPermissions';
import { type EventSession, writeEvent } from './eventWrite';

export type CatalogNavigation = { filters?: string | null; created?: boolean };

export default function EventCreatePage(session: EventSession) {
  const { revokeAdminAccess } = useAccountProfile();
  const navigate = useNavigate();
  const location = useLocation();
  const { filters } = (location.state ?? {}) as CatalogNavigation;

  function returnToCatalog(created = false) {
    navigate('/events/manage', { replace: true, state: { filters, created } satisfies CatalogNavigation });
  }

  async function createEvent(details: EventDetails & { availableSeats?: number }) {
    const result = await writeEvent(session, {
      path: '', method: 'POST', body: details, fallback: 'Unable to save the event.',
    });
    if (result === 'saved') returnToCatalog(true);
    if (result === 'forbidden') revokeAdminAccess();
  }

  return (
    <EventAdminGate title="Add event" filters={filters}>
      <main className="mx-auto max-w-3xl px-4 py-8 text-slate-900 sm:px-6">
        <h1 className="mb-6 text-3xl font-semibold">Add event</h1>
        <EventDetailsForm onSave={createEvent} onCancel={() => returnToCatalog()} />
      </main>
    </EventAdminGate>
  );
}
