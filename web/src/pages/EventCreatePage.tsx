import { useLocation } from 'react-router-dom';
import EventAdminGate from './EventAdminGate';
import { ManagementCatalog } from './ManageEvents';
import type { EventSession } from './eventWrite';

export type CatalogNavigation = { filters?: string | null; created?: boolean };

export default function EventCreatePage(session: EventSession) {
  const { state } = useLocation();
  const { filters } = (state ?? {}) as CatalogNavigation;

  return (
    <EventAdminGate title="Add event" filters={filters}>
      <ManagementCatalog session={session} initialFilters={filters} creating />
    </EventAdminGate>
  );
}
