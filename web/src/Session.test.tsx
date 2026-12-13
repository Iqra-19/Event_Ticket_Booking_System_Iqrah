import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { BrowserRouter, Link, MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const apiBase = 'http://api.example.test:4100';
const demoUser = { id: 'demo-id', name: 'Demo Customer', email: 'customer@example.test', role: 'customer' };
const mockToken = 'synthetic-access-token';
const validLogin = { email: demoUser.email, password: 'Synthetic sign-in passphrase' };
const dashboardUser = { ...demoUser, name: 'Current Profile', role: 'admin' };

function submitLogin(details = validLogin) {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: details.email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: details.password } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
}

function RouteStatus() {
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  return (
    <>
      <output aria-label="Current route">{pathname} {navigation}</output>
      <Link to="/dashboard">Visit dashboard</Link>
    </>
  );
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

it('Evently redesign T001 shares the account profile across dashboard and booking history', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', mockToken);
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json({ user: demoUser }))
    .mockResolvedValueOnce(Response.json({ events: [] }))
    .mockResolvedValueOnce(Response.json({ bookings: [] }))
    .mockResolvedValueOnce(Response.json({ bookings: [] }));
  openApp('/dashboard', fetchApi);

  const navigation = screen.getByRole('navigation', { name: 'Main navigation' });
  expect(within(navigation).getByRole('link', { name: 'Dashboard' }).getAttribute('aria-current')).toBe('page');
  await screen.findByText(demoUser.name);
  fireEvent.click(within(navigation).getByRole('link', { name: 'My Bookings' }));

  expect(await screen.findByRole('heading', { name: 'My Bookings' })).toBeTruthy();
  expect(await screen.findByText('You have no bookings yet.')).toBeTruthy();
  expect(screen.getByText(demoUser.name)).toBeTruthy();
  expect(within(navigation).getByRole('link', { name: 'My Bookings' }).getAttribute('aria-current')).toBe('page');
  expect(within(navigation).getByRole('link', { name: 'Dashboard' }).hasAttribute('aria-current')).toBe(false);
  expect(fetchApi.mock.calls.map(([url]) => url)).toEqual([
    `${apiBase}/api/auth/me`, `${apiBase}/api/events`, `${apiBase}/api/bookings/me`, `${apiBase}/api/bookings/me`,
  ]);
});

it('Evently redesign T001 keeps navigation available and retries a failed profile read', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', mockToken);
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ user: demoUser }))
    .mockResolvedValueOnce(Response.json({ events: [] }))
    .mockResolvedValueOnce(Response.json({ bookings: [] }));
  openApp('/dashboard', fetchApi);

  const navigation = screen.getByRole('navigation', { name: 'Main navigation' });
  expect(within(navigation).getByRole('link', { name: 'Browse events' }).getAttribute('href')).toBe('/events');
  expect(await screen.findByRole('alert')).toHaveProperty('textContent', 'Unable to load your profile.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry profile' }));

  expect(await screen.findByText(demoUser.name)).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
  const profileReads = fetchApi.mock.calls.filter(([url]) => url === `${apiBase}/api/auth/me`);
  expect(profileReads).toHaveLength(2);
  expect(profileReads[1][1]).toEqual(expect.objectContaining({
    headers: { Authorization: `Bearer ${mockToken}` },
  }));
});

it('T020 replaces a signed-out dashboard visit with sign-in', async () => {
  const fetchApi = vi.fn().mockResolvedValue(Response.json({ status: 'ok' }));
  openApp('/dashboard', fetchApi);

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/login REPLACE');
  expect(fetchApi).not.toHaveBeenCalled();
});

it('Evently redesign T002 keeps entered credentials and allows retry after a failed request', async () => {
  const fetchApi = vi.fn()
    .mockRejectedValueOnce(new Error('Network unavailable'))
    .mockResolvedValueOnce(Response.json({ token: mockToken, user: demoUser }))
    .mockResolvedValueOnce(Response.json({ user: demoUser }));
  openApp('/login', fetchApi);
  submitLogin();

  expect((await screen.findByRole('alert')).textContent).toBe('Unable to sign in. Try again.');
  expect(screen.getByLabelText('Email')).toHaveProperty('value', validLogin.email);
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeTruthy();
});

it('T023 shows rejected credentials and leaves the session signed out', async () => {
  const fetchApi = vi.fn().mockResolvedValue(Response.json({
    error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
  }, { status: 401 }));
  openApp('/login', fetchApi);
  submitLogin();

  expect((await screen.findByRole('alert')).textContent).toBe('Invalid email or password.');
  expect(screen.getByLabelText('Current route').textContent).toBe('/login POP');
  expect(screen.getByRole('button', { name: 'Sign in' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Visit dashboard' }));
  expect(screen.getByLabelText('Current route').textContent).toBe('/login REPLACE');
  expect(fetchApi).toHaveBeenCalledOnce();
});

it('T024 sends the current Bearer token and displays the profile returned by the API', async () => {
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json({ token: mockToken, user: demoUser }))
    .mockResolvedValueOnce(Response.json({ user: dashboardUser }))
    .mockResolvedValueOnce(Response.json({ events: [] }));
  openApp('/login', fetchApi);
  submitLogin();

  expect(await screen.findByText(dashboardUser.name)).toBeTruthy();
  expect(screen.getByText(dashboardUser.email)).toBeTruthy();
  expect(fetchApi).toHaveBeenNthCalledWith(2, `${apiBase}/api/auth/me`, expect.objectContaining({
    method: 'GET', headers: { Authorization: `Bearer ${mockToken}` },
  }));
});

it('T025 T029 signs out and prevents a remount from using the old token', async () => {
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json({ token: mockToken, user: demoUser }))
    .mockResolvedValueOnce(Response.json({ user: dashboardUser }))
    .mockResolvedValueOnce(Response.json({ events: [] }));
  const app = openApp('/login', fetchApi);
  submitLogin();
  await screen.findByText(dashboardUser.name);

  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/login REPLACE');
  app.unmount();
  openApp('/dashboard', fetchApi);
  expect(screen.getByLabelText('Current route').textContent).toBe('/login REPLACE');
  expect(fetchApi).toHaveBeenCalledTimes(3);
});

it('T026 T029 clears the session across remounts after a current 401', async () => {
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json({ token: mockToken, user: demoUser }))
    .mockResolvedValueOnce(new Response(null, { status: 401 }));
  const app = openApp('/login', fetchApi);
  submitLogin();

  await waitFor(() => expect(screen.getByLabelText('Current route').textContent).toBe('/login REPLACE'));
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy();
  app.unmount();
  openApp('/dashboard', fetchApi);
  expect(screen.getByLabelText('Current route').textContent).toBe('/login REPLACE');
  expect(fetchApi).toHaveBeenCalledTimes(2);
});

it('T026 T029 keeps a newer session across remounts after a stale 401', async () => {
  let finishOldRequest!: (response: Response) => void;
  const oldRequest = new Promise<Response>((resolve) => { finishOldRequest = resolve; });
  const nextToken = 'new-synthetic-access-token';
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json({ token: mockToken, user: demoUser }))
    .mockReturnValueOnce(oldRequest)
    .mockResolvedValueOnce(Response.json({ token: nextToken, user: demoUser }))
    .mockResolvedValueOnce(Response.json({ user: dashboardUser }))
    .mockResolvedValueOnce(Response.json({ events: [] }))
    .mockResolvedValueOnce(Response.json({ user: dashboardUser }))
    .mockResolvedValueOnce(Response.json({ events: [] }));
  const app = openApp('/login', fetchApi);
  submitLogin();
  await waitFor(() => expect(fetchApi).toHaveBeenCalledTimes(2));
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  submitLogin();
  await screen.findByText(dashboardUser.name);

  await act(async () => { finishOldRequest(new Response(null, { status: 401 })); await oldRequest; });
  expect(screen.getByLabelText('Current route').textContent).toBe('/dashboard PUSH');
  expect(screen.getByText(dashboardUser.name)).toBeTruthy();
  expect(fetchApi).toHaveBeenNthCalledWith(4, `${apiBase}/api/auth/me`, expect.objectContaining({
    headers: { Authorization: `Bearer ${nextToken}` },
  }));
  app.unmount();
  openApp('/dashboard', fetchApi);
  expect(await screen.findByText(dashboardUser.name)).toBeTruthy();
  expect(fetchApi).toHaveBeenNthCalledWith(6, `${apiBase}/api/auth/me`, expect.objectContaining({
    headers: { Authorization: `Bearer ${nextToken}` },
  }));
});

it('T029 restores the Bearer session when the app remounts at the dashboard URL', async () => {
  const originalUrl = window.location.href;
  const fetchApi = vi.fn()
    .mockResolvedValueOnce(Response.json({ token: mockToken, user: demoUser }))
    .mockResolvedValueOnce(Response.json({ user: dashboardUser }))
    .mockResolvedValueOnce(Response.json({ events: [] }))
    .mockResolvedValueOnce(Response.json({ user: dashboardUser }))
    .mockResolvedValueOnce(Response.json({ events: [] }));
  vi.stubEnv('VITE_API_BASE_URL', apiBase);
  vi.stubGlobal('fetch', fetchApi);

  try {
    window.history.replaceState(null, '', '/login');
    const firstApp = render(<BrowserRouter><App /></BrowserRouter>);
    submitLogin();
    await screen.findByText(dashboardUser.name);
    expect(window.location.pathname).toBe('/dashboard');
    firstApp.unmount();

    render(<BrowserRouter><App /></BrowserRouter>);
    expect(await screen.findByText(dashboardUser.name)).toBeTruthy();
    expect(window.location.pathname).toBe('/dashboard');
    expect(fetchApi).toHaveBeenNthCalledWith(4, `${apiBase}/api/auth/me`, expect.objectContaining({
      headers: { Authorization: `Bearer ${mockToken}` },
    }));
  } finally {
    cleanup();
    window.history.replaceState(null, '', originalUrl);
  }
});

it('T021 opens sign-in from the home page', async () => {
  openApp('/');
  fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/login PUSH');
});

it('T021 starts a session and opens the protected dashboard after successful login', async () => {
  const fetchApi = vi.fn().mockResolvedValueOnce(Response.json({ token: mockToken, user: demoUser }))
    .mockResolvedValueOnce(Response.json({ user: demoUser }));
  openApp('/login', fetchApi);
  submitLogin();

  expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/dashboard PUSH');
  expect(fetchApi).toHaveBeenCalledWith(`${apiBase}/api/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(validLogin),
  });
});

it.each([
  { scenario: 'missing email', field: 'email', value: '', message: 'Enter an email address.' },
  { scenario: 'malformed email', field: 'email', value: 'invalid-email', message: 'Enter a valid email address.' },
  {
    scenario: 'overlong email', field: 'email', message: 'Use at most 254 characters.',
    value: `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.test`,
  },
  { scenario: 'empty password', field: 'password', value: '', message: 'Enter a password.' },
  { scenario: '73-byte password', field: 'password', value: `${'😀'.repeat(18)}a`, message: 'Use at most 72 UTF-8 bytes.' },
])('T022 shows an error for $scenario without submitting', async ({ field, value, message }) => {
  const fetchApi = vi.fn().mockResolvedValue(Response.json({ token: mockToken, user: demoUser }));
  openApp('/login', fetchApi);
  submitLogin({ ...validLogin, [field]: value });

  const feedback = await screen.findByText(message);
  const input = screen.getByLabelText(field === 'email' ? 'Email' : 'Password');
  expect(input.getAttribute('aria-describedby')).toBe(feedback.id);
  expect(feedback.id).not.toBe('');
  expect(screen.getByLabelText('Current route').textContent).toBe('/login POP');
  expect(fetchApi).not.toHaveBeenCalled();
});
