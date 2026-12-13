import type { ReactNode } from 'react';
import type { CatalogState } from '../hooks/useCatalog';

export default function CatalogResults({ catalog, filtered, refresh, clearFilters, children }: {
  catalog: CatalogState;
  filtered: boolean;
  refresh: () => void;
  clearFilters: () => void;
  children: ReactNode;
}) {
  if (catalog.status === 'loading') {
    return <p role="status" className="evently-catalog-feedback">Loading events…</p>;
  }
  if (catalog.status === 'error') {
    return (
      <div className="evently-catalog-feedback">
        <p role="alert">{catalog.message}</p>
        <button className="evently-catalog-secondary" type="button" onClick={refresh}>Retry</button>
      </div>
    );
  }
  return (
    <>
      <div className="evently-catalog-results">
        <p role="status">{catalog.events.length} {catalog.events.length === 1 ? 'event' : 'events'} found</p>
        <p>Soonest first</p>
      </div>
      {catalog.events.length === 0 ? (
        <div className="evently-catalog-feedback">
          <p role="status">{filtered ? 'No events match your filters.' : 'No upcoming events.'}</p>
          {filtered && (
            <button className="evently-catalog-secondary" type="button" onClick={clearFilters}>Clear all filters</button>
          )}
        </div>
      ) : children}
    </>
  );
}
