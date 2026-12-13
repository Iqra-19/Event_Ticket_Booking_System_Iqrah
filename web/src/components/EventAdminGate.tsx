import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import EventAccessDenied from './EventAccessDenied';
import { useAccountProfile, useEventPermission } from '../context/EventPermissions';
import type { CatalogNavigation } from '../lib/catalogNavigation';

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
    <main className="evently-catalog">
      <div className="evently-catalog-heading"><h1>{title}</h1></div>
      {permission === 'loading' ? (
        <p role="status" className="evently-catalog-feedback">Checking event permissions…</p>
      ) : (
        <div className="evently-catalog-feedback">
          <p role="alert">Unable to verify event permissions.</p>
          <div className="evently-catalog-actions">
            <button className="evently-catalog-secondary" type="button" onClick={retry}>Retry profile</button>
            <Link className="evently-catalog-secondary" to="/events" state={{ filters } satisfies CatalogNavigation}>
              Back to events
            </Link>
          </div>
        </div>
      )}
    </main>
  );
}
