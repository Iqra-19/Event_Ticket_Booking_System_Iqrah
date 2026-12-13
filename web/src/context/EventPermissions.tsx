// Shared account profile and event-admin permission for all signed-in screens.
// The role always comes from the server (GET /api/auth/me), never from the token, so admin controls appear only
// after the current role has been verified.

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from 'react';

type Permission = 'loading' | 'admin' | 'customer' | 'error';
type PublicUser = { id: string; name: string; email: string; role: 'customer' | 'admin' };
type Profile = { status: 'ready'; user: PublicUser } | { status: 'loading' | 'error' };
const loadingProfile: Profile = { status: 'loading' };
const EventPermissionsContext = createContext<{
  profile: Profile;
  adminAccessRevoked: boolean;
  revokeAdminAccess: () => void;
  retry: () => void;
} | null>(null);

/** The loaded profile plus actions to retry loading it or to drop admin access after a 403. */
export function useAccountProfile() {
  const account = useContext(EventPermissionsContext);
  if (!account) throw new Error('Account profile requires an EventPermissionsProvider.');
  return account;
}

/** Reduces the profile to one value: loading, error, or the verified role. */
export function useEventPermission(): Permission {
  const { profile } = useAccountProfile();
  return profile.status === 'ready' ? profile.user.role : profile.status;
}

/** True only for a verified admin whose access has not been revoked by a rejected write. */
export function useCanManageEvents() {
  const { profile, adminAccessRevoked } = useAccountProfile();
  return profile.status === 'ready' && profile.user.role === 'admin' && !adminAccessRevoked;
}

/**
 * Loads the profile for the current token. The `scope` is part of the request identity, so entering a different
 * area (for example event management) checks the role again. A revoked admin therefore cannot keep a stale view.
 */
export function EventPermissionsProvider({ token, scope = '', onUnauthorized, children }: {
  token: string;
  scope?: string;
  onUnauthorized: (token: string) => void;
  children: ReactNode;
}) {
  const [attempt, setAttempt] = useState(0);
  const request = useMemo(() => ({ token, scope, attempt }), [token, scope, attempt]);
  const [result, setResult] = useState<{ request: typeof request; profile: Profile }>();
  const [revokedToken, setRevokedToken] = useState<string | null>(null);

  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    const controller = new AbortController();
    const { signal } = controller;

    function finish(profile: Profile) {
      if (signal.aborted) return;
      setResult({ request, profile });
      if (profile.status === 'ready') setRevokedToken(null);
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
  }, [request, token, onUnauthorized]);

  // A result only counts if it belongs to the current request. Anything else is treated as still loading.
  const profile = result?.request === request ? result.profile : loadingProfile;
  return (
    <EventPermissionsContext value={{
      profile,
      adminAccessRevoked: revokedToken === token,
      revokeAdminAccess: () => setRevokedToken(token),
      retry: () => setAttempt((current) => current + 1),
    }}>
      {children}
    </EventPermissionsContext>
  );
}
