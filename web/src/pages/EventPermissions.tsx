import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

type Permission = 'loading' | 'admin' | 'customer' | 'error';
const EventPermissionsContext = createContext<Permission>('loading');

export function useEventPermission() {
  return useContext(EventPermissionsContext);
}

export function useCanManageEvents() {
  return useEventPermission() === 'admin';
}

export function EventPermissionsProvider({ token, onUnauthorized, children }: {
  token: string;
  onUnauthorized: (token: string) => void;
  children: ReactNode;
}) {
  const [profile, setProfile] = useState<{ token: string; permission: Permission }>();

  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    const controller = new AbortController();
    const { signal } = controller;

    async function resolveProfile() {
      if (!baseUrl) throw new Error('Missing API base URL');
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
      if (!response.ok) throw new Error('Unable to load profile');
      const result: { user?: { role?: unknown } } | null = await response.json();
      const role = result?.user?.role;
      if (role !== 'admin' && role !== 'customer') throw new Error('Invalid profile role');
      if (!signal.aborted) setProfile({ token, permission: role });
    }

    void resolveProfile().catch(() => {
      if (!signal.aborted) setProfile({ token, permission: 'error' });
    });
    return () => controller.abort();
  }, [token, onUnauthorized]);

  return (
    <EventPermissionsContext value={profile?.token === token ? profile.permission : 'loading'}>
      {children}
    </EventPermissionsContext>
  );
}
