import { Link } from 'react-router-dom';
import type { CatalogNavigation } from './EventCreatePage';

export default function EventAccessDenied({ filters, onReturn }: {
  filters?: string | null;
  onReturn?: () => void;
}) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-slate-900 sm:px-6">
      <h1 className="mb-4 text-3xl font-semibold">Access denied</h1>
      <p role="alert" className="mb-4">Admin access is required.</p>
      <Link className="underline" to="/events" state={{ filters } satisfies CatalogNavigation} onClick={onReturn}>
        Back to events
      </Link>
    </main>
  );
}
