// Route for /events/new: the admin-guarded management workspace opened in creation mode.

import { useLocation } from 'react-router-dom';
import type { CatalogNavigation } from '../lib/catalogNavigation';
import EventAdminGate from '../components/EventAdminGate';
import { ManagementCatalog } from './ManageEvents';
import type { EventSession } from '../lib/eventWrite';

export default function EventCreatePage(session: EventSession) {
  const { state } = useLocation();
  const { filters } = (state ?? {}) as CatalogNavigation;

  return (
    <EventAdminGate title="Add event" filters={filters}>
      <ManagementCatalog session={session} initialFilters={filters} creating />
    </EventAdminGate>
  );
}
