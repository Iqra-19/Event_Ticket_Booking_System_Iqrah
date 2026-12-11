import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const apiBase = 'http://api.example.test:4100';

function RouteStatus() {
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  return <output aria-label="Current route">{pathname} {navigation}</output>;
}

function openApp(path: string, fetchApi = vi.fn().mockResolvedValue(Response.json({ status: 'ok' }))) {
  vi.stubEnv('VITE_API_BASE_URL', `${apiBase}/`);
  vi.stubGlobal('fetch', fetchApi);
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <RouteStatus />
    </MemoryRouter>,
  );
}

it('T020 replaces a signed-out dashboard visit with sign-in', async () => {
  const fetchApi = vi.fn().mockResolvedValue(Response.json({ status: 'ok' }));
  openApp('/dashboard', fetchApi);

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/login REPLACE');
  expect(fetchApi).not.toHaveBeenCalled();
});
