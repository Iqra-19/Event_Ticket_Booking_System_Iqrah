// Shows the result count and the loading, error, empty and no-matches states for an event list.

import type { ReactNode } from 'react';
import type { CatalogState } from '../hooks/useCatalog';
import { catalogFeedback, catalogResults, catalogSecondary } from '../lib/catalogClasses';

/** Renders its children (the events) only when there are results, and otherwise the right message and next action. */
export default function CatalogResults({ catalog, filtered, refresh, clearFilters, children }: {
  catalog: CatalogState;
  filtered: boolean;
  refresh: () => void;
  clearFilters: () => void;
  children: ReactNode;
}) {
  if (catalog.status === 'loading') {
    return <p role="status" className={catalogFeedback}>Loading events…</p>;
  }
  if (catalog.status === 'error') {
    return (
      <div className={catalogFeedback}>
        <p role="alert">{catalog.message}</p>
        <button className={catalogSecondary} type="button" onClick={refresh}>Retry</button>
      </div>
    );
  }
  return (
    <>
      <div className={catalogResults}>
        <p role="status">{catalog.events.length} {catalog.events.length === 1 ? 'event' : 'events'} found</p>
        <p>Soonest first</p>
      </div>
      {catalog.events.length === 0 ? (
        <div className={catalogFeedback}>
          <p role="status">{filtered ? 'No events match your filters.' : 'No upcoming events.'}</p>
          {filtered && (
            <button className={catalogSecondary} type="button" onClick={clearFilters}>Clear all filters</button>
          )}
        </div>
      ) : children}
    </>
  );
}
