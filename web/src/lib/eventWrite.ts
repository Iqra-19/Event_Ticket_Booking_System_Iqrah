export type EventSession = { token: string; onUnauthorized: (token: string) => void };

export async function writeEvent({ token, onUnauthorized }: EventSession, {
  path, method, body, fallback, onSaved,
}: {
  path: string;
  method: 'POST' | 'PUT' | 'DELETE';
  body?: object;
  fallback: string;
  onSaved?: (body: unknown) => void;
}) {
  const baseUrl = import.meta.env.VITE_API_BASE_URL;
  if (!baseUrl) throw new Error(fallback);
  const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/events${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  }).catch(() => undefined);
  if (response?.status === 401) {
    onUnauthorized(token);
    return 'unauthenticated';
  }
  if (response?.status === 403) return 'forbidden';
  if (!response?.ok) {
    const result = await response?.json().catch(() => undefined);
    throw new Error(typeof result?.error?.message === 'string' && result.error.message ? result.error.message : fallback);
  }
  if (onSaved) onSaved(await response.json().catch(() => undefined));
  return 'saved';
}
