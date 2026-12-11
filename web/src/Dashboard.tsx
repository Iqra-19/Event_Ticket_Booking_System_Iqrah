import { useEffect, useState } from 'react';

type PublicUser = { id: string; name: string; email: string; role: 'customer' | 'admin' };

export default function Dashboard({ token }: { token: string }) {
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
      if (!response.ok) return;
      const { user } = await response.json() as { user: PublicUser };
      if (!request.signal.aborted) setUser(user);
    }).catch(() => undefined);

    return () => request.abort();
  }, [token]);

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Dashboard</h1>
      {user && (
        <div>
          <p className="font-medium">{user.name}</p>
          <p>{user.email}</p>
        </div>
      )}
    </main>
  );
}
