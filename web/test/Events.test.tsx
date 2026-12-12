import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../src/App';

const apiBase = 'http://api.example.test:4100';
const user = { id: 'fixture-user', name: 'Catalog Customer', email: 'customer@example.test', role: 'customer' };
const event = {
  id: 'fixture-event', eventCode: 'JAZZ-01', name: 'Jazz Night', venue: 'Concert Hall', category: 'Music',
  startsAt: '2030-06-20T13:30:00.000Z', ticketPrice: '125.50', availableSeats: 0,
};

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function NavigationFixture() {
  const { pathname } = useLocation();
  return (
    <>
      <output aria-label="Current route">{pathname}</output>
      <Link to="/dashboard">Visit dashboard</Link>
      <Link to="/events">Visit events</Link>
    </>
  );
}

function openApp(path: string, fetchApi: typeof fetch) {
  vi.stubEnv('VITE_API_BASE_URL', `${apiBase}/`);
  vi.stubGlobal('fetch', fetchApi);
  render(<MemoryRouter initialEntries={[path]}><App /><NavigationFixture /></MemoryRouter>);
}

async function signIn() {
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: user.email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Synthetic sign-in passphrase' } });
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
  await screen.findByText(user.name);
}

function openCatalog() {
  return fireEvent.click(screen.getByRole('link', { name: 'Browse events' }));
}

function sessionFetch() {
  return vi.fn()
    .mockResolvedValueOnce(Response.json({ token: 'first-token', user }))
    .mockResolvedValueOnce(Response.json({ user }));
}

it('T005 renders all catalog fields from the authenticated event list', async () => {
  const fetchApi = sessionFetch().mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();

  expect(await screen.findByRole('heading', { name: event.name })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/events');
  expect(fetchApi).toHaveBeenLastCalledWith(`${apiBase}/api/events`, expect.objectContaining({
    method: 'GET', headers: { Authorization: 'Bearer first-token' },
  }));
  const localStart = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    .format(new Date(event.startsAt));
  const price = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' })
    .format(Number(event.ticketPrice));
  for (const detail of [event.eventCode, event.venue, event.category, localStart, price, 'Sold out']) {
    expect(screen.getByText(detail)).toBeTruthy();
  }
});

it('T005 redirects a signed-out events visit to sign-in without requesting the catalog', async () => {
  const fetchApi = vi.fn().mockResolvedValue(Response.json({ status: 'ok' }));
  openApp('/events', fetchApi);

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/login');
  expect(fetchApi).not.toHaveBeenCalled();
});

it('T005 clears the current session when its events request returns 401', async () => {
  const fetchApi = sessionFetch().mockResolvedValueOnce(new Response(null, { status: 401 }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Visit dashboard' }));
  expect(screen.getByLabelText('Current route').textContent).toBe('/login');
  expect(fetchApi).toHaveBeenCalledTimes(3);
});

it('T005 preserves the latest session when an old events request returns 401', async () => {
  let respond!: (response: Response) => void;
  const oldCatalog = new Promise<Response>((resolve) => { respond = resolve; });
  const fetchApi = sessionFetch()
    .mockReturnValueOnce(oldCatalog)
    .mockResolvedValueOnce(Response.json({ user }))
    .mockResolvedValueOnce(Response.json({ token: 'new-token', user }))
    .mockResolvedValueOnce(Response.json({ user }))
    .mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  fireEvent.click(screen.getByRole('link', { name: 'Visit dashboard' }));
  await screen.findByText(user.name);
  fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });

  await act(async () => { respond(new Response(null, { status: 401 })); await oldCatalog; });
  expect(screen.getByLabelText('Current route').textContent).toBe('/events');
  expect(screen.getByRole('heading', { name: event.name })).toBeTruthy();
  expect(fetchApi).toHaveBeenLastCalledWith(`${apiBase}/api/events`, expect.objectContaining({
    headers: { Authorization: 'Bearer new-token' },
  }));
});
