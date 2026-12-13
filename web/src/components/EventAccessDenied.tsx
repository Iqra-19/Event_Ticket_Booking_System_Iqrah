// Screen shown to signed-in users who are not admins when they open an admin page or an admin write is rejected.

import { Link } from 'react-router-dom';
import type { CatalogNavigation } from '../lib/catalogNavigation';

export default function EventAccessDenied({ filters }: {
  filters?: string | null;
}) {
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-slate-900 sm:px-6">
      <h1 className="mb-4 text-3xl font-semibold">Access denied</h1>
      <p role="alert" className="mb-4">Admin access is required.</p>
      <Link className="underline" to="/events" state={{ filters } satisfies CatalogNavigation}>
        Back to events
      </Link>
    </main>
  );
}
