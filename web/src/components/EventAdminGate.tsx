// Guard for admin pages: renders its children only after the account is verified as an admin.

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import EventAccessDenied from './EventAccessDenied';
import { useAccountProfile, useEventPermission } from '../context/EventPermissions';
import { catalogActions, catalogFeedback, catalogHeading, catalogPage, catalogSecondary, catalogTitle } from '../lib/catalogClasses';
import type { CatalogNavigation } from '../lib/catalogNavigation';

/** Customers and revoked admins see Access denied. While the role is unknown, only a status or retry is shown. */
export default function EventAdminGate({ title, filters, children }: {
  title: string;
  filters?: string | null;
  children: ReactNode;
}) {
  const permission = useEventPermission();
  const { retry, adminAccessRevoked } = useAccountProfile();

  if (permission === 'customer' || (permission === 'admin' && adminAccessRevoked)) {
    return <EventAccessDenied filters={filters} />;
  }
  if (permission === 'admin') return children;

  return (
    <main className={catalogPage}>
      <div className={catalogHeading}><h1 className={catalogTitle}>{title}</h1></div>
      {permission === 'loading' ? (
        <p role="status" className={catalogFeedback}>Checking event permissions…</p>
      ) : (
        <div className={catalogFeedback}>
          <p role="alert">Unable to verify event permissions.</p>
          <div className={catalogActions}>
            <button className={catalogSecondary} type="button" onClick={retry}>Retry profile</button>
            <Link className={catalogSecondary} to="/events" state={{ filters } satisfies CatalogNavigation}>
              Back to events
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
