import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

const EventPermissionsContext = createContext(false);

export function useCanManageEvents() {
  return useContext(EventPermissionsContext);
}

export function EventPermissionsProvider({ token, onUnauthorized, children }: {
  token: string;
  onUnauthorized: (token: string) => void;
  children: ReactNode;
}) {
  const [adminToken, setAdminToken] = useState<string | null>(null);

  useEffect(() => {
    setAdminToken(null);
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    if (!baseUrl) return;
    const controller = new AbortController();
    const { signal } = controller;

    async function resolveProfile() {
      const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/auth/me`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}` },
        signal,
      });
      if (signal.aborted) return;
      if (response.status === 401) {
        onUnauthorized(token);
        return;
      }
      if (!response.ok) return;
      const profile: { user?: { role?: unknown } } | null = await response.json();
      if (!signal.aborted && profile?.user?.role === 'admin') setAdminToken(token);
    }

    void resolveProfile().catch(() => undefined);
    return () => controller.abort();
  }, [token, onUnauthorized]);

  return <EventPermissionsContext value={adminToken === token}>{children}</EventPermissionsContext>;
}
