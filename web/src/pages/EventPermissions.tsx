import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';

type Permission = 'loading' | 'admin' | 'customer' | 'error';
type PublicUser = { id: string; name: string; email: string; role: 'customer' | 'admin' };
type Profile = { status: 'ready'; user: PublicUser } | { status: 'loading' | 'error' };
const loadingProfile: Profile = { status: 'loading' };
const EventPermissionsContext = createContext<{ profile: Profile; retry: () => void } | null>(null);

export function useAccountProfile() {
  const account = useContext(EventPermissionsContext);
  if (!account) throw new Error('Account profile requires an EventPermissionsProvider.');
  return account;
}

export function useEventPermission(): Permission {
  const { profile } = useAccountProfile();
  return profile.status === 'ready' ? profile.user.role : profile.status;
}

export function useCanManageEvents() {
  return useEventPermission() === 'admin';
}

export function EventPermissionsProvider({ token, scope = '', onUnauthorized, children }: {
  token: string;
  scope?: string;
  onUnauthorized: (token: string) => void;
  children: ReactNode;
}) {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<{ token: string; scope: string; attempt: number; profile: Profile }>();

  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    const controller = new AbortController();
    const { signal } = controller;

    function finish(profile: Profile) {
      if (!signal.aborted) setResult({ token, scope, attempt, profile });
    }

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
      const body: { user?: PublicUser } | null = await response.json();
      const user = body?.user;
      if (!user || (user.role !== 'admin' && user.role !== 'customer')
        || typeof user.name !== 'string' || typeof user.email !== 'string') {
        throw new Error('Invalid profile');
      }
      finish({ status: 'ready', user });
    }

    void resolveProfile().catch(() => finish({ status: 'error' }));
    return () => controller.abort();
  }, [token, scope, attempt, onUnauthorized]);

  const profile = result?.token === token && result.scope === scope && result.attempt === attempt
    ? result.profile
    : loadingProfile;
  return (
    <EventPermissionsContext value={{ profile, retry: () => setAttempt((current) => current + 1) }}>
      {children}
    </EventPermissionsContext>
  );
}
