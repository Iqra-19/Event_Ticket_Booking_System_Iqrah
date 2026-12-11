import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const apiBase = 'http://api.example.test:4100';
const demoUser = { id: 'demo-id', name: 'Demo Customer', email: 'customer@example.test', role: 'customer' };
const mockToken = 'synthetic-access-token';
const validLogin = { email: demoUser.email, password: 'Synthetic sign-in passphrase' };

function submitLogin(details = validLogin) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: details.email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: details.password } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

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

it('T021 opens sign-in from the home page', async () => {
  openApp('/');
  fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/login PUSH');
});

it('T021 starts a session and opens the protected dashboard after successful login', async () => {
  const fetchApi = vi.fn().mockResolvedValue(Response.json({ token: mockToken, user: demoUser }));
  openApp('/login', fetchApi);
  submitLogin();

  expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/dashboard PUSH');
  expect(fetchApi).toHaveBeenCalledWith(`${apiBase}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(validLogin),
  });
});
