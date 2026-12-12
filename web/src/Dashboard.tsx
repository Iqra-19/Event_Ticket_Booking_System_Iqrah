import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

type PublicUser = { id: string; name: string; email: string; role: 'customer' | 'admin' };

type DashboardProps = { token: string; onSignOut: () => void; onUnauthorized: (token: string) => void };

export default function Dashboard({ token, onSignOut, onUnauthorized }: DashboardProps) {
  const [user, setUser] = useState<PublicUser | null>(null);

  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    if (!baseUrl) return;
    const request = new AbortController();

    fetch(`${baseUrl.replace(/\/+$/, '')}/api/auth/me`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
      signal: request.signal,
    }).then(async (response) => {
      if (request.signal.aborted) return;
      if (response.status === 401) {
        onUnauthorized(token);
        return;
      }
      if (!response.ok) return;
      const { user } = await response.json() as { user: PublicUser };
      if (!request.signal.aborted) setUser(user);
    }).catch(() => undefined);

    return () => request.abort();
  }, [token, onUnauthorized]);

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Dashboard</h1>
      {user && (
        <div>
          <p className="font-medium">{user.name}</p>
          <p>{user.email}</p>
        </div>
      )}
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/events" className="rounded bg-slate-900 px-4 py-2 font-medium text-white">
          Browse events
        </Link>
        <Link to="/bookings" className="rounded border border-slate-500 px-4 py-2 font-medium">
          My Bookings
        </Link>
        <button type="button" onClick={onSignOut} className="rounded border border-slate-500 px-4 py-2">
          Sign out
        </button>
      </div>
    </main>
  );
}
