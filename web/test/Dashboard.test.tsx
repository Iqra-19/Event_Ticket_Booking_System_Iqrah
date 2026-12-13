import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../src/App';

const base = 'http://api.example.test:4100';
const customer = { id: 'customer', name: 'Nisha Rao', email: 'nisha@example.test', role: 'customer' };
const admin = { id: 'admin', name: 'Dev Shah', email: 'dev@example.test', role: 'admin' };
const events = ['Concert', 'Book fair', 'Theatre', 'Kite festival'].map((name, index) => ({
  id: String(index), eventCode: `EVT10${index}`, name, venue: 'City Hall', category: name,
  startsAt: `2030-06-${20 + index}T13:30:00.000Z`, ticketPrice: '199.00', availableSeats: 4,
}));

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function openDashboard(
  catalog: () => Promise<Response>,
  history: () => Promise<Response>,
  profile = async () => Response.json({ user: customer }),
) {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'customer-token');
  vi.stubEnv('VITE_API_BASE_URL', base);
  const fetchApi = vi.fn((url: string, _options?: RequestInit) => {
    if (url === `${base}/api/auth/me`) return profile();
    if (url === `${base}/api/events`) return catalog();
    if (url === `${base}/api/bookings/me`) return history();
    throw new Error(`Unexpected request: ${url}`);
  });
  vi.stubGlobal('fetch', fetchApi);
  render(<MemoryRouter initialEntries={['/dashboard']}><App /></MemoryRouter>);
  return fetchApi;
}

it('Evently redesign T007 shows admin shortcuts and inventory only after verifying the role', async () => {
  let verify!: (response: Response) => void;
  const profile = new Promise<Response>((resolve) => { verify = resolve; });
  const catalog = vi.fn(async () => Response.json({
    events: [{ ...events[0], availableSeats: 0 }, { ...events[1], availableSeats: 28 }, ...events.slice(2)],
  }));
  const history = vi.fn(async () => Response.json({ bookings: [] }));
  const fetchApi = openDashboard(catalog, history, () => profile);
  const dashboard = within(screen.getByRole('main'));
  expect(dashboard.queryByRole('link', { name: 'Manage events' })).toBeNull();
  expect(catalog).not.toHaveBeenCalled();

  await act(async () => { verify(Response.json({ user: admin })); });
  expect(dashboard.getByText('Welcome back, Dev Shah')).toBeTruthy();
  expect(dashboard.getByRole('link', { name: 'Manage events' }).getAttribute('href')).toBe('/events/manage');
  expect(dashboard.getByRole('link', { name: 'Add event' }).getAttribute('href')).toBe('/events/new');
  const inventory = within(await dashboard.findByRole('list', { name: 'Upcoming event inventory' }));
  expect(inventory.getAllByRole('heading').map((heading) => heading.textContent))
    .toEqual(events.slice(0, 3).map((event) => event.name));
  expect(inventory.getByText('Sold out')).toBeTruthy();
  expect(inventory.getByText('28 seats available')).toBeTruthy();
  expect(dashboard.queryByRole('region', { name: 'Dashboard counts' })).toBeNull();
  expect(history).not.toHaveBeenCalled();
  expect(fetchApi).toHaveBeenCalledWith(`${base}/api/events`, expect.objectContaining({
    method: 'GET', headers: { Authorization: 'Bearer customer-token' },
  }));
});

it('Evently redesign T007 leaves admin shortcuts available when inventory fails and can retry', async () => {
  const catalog = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementation(async () => Response.json({ events: [] }));
  openDashboard(catalog, async () => Response.json({ bookings: [] }), async () => Response.json({ user: admin }));
  const dashboard = within(screen.getByRole('main'));

  expect((await dashboard.findByRole('alert')).textContent).toBe('Unable to load events.');
  expect(dashboard.getByRole('link', { name: 'Manage events' }).getAttribute('href')).toBe('/events/manage');
  expect(dashboard.getByRole('link', { name: 'Add event' }).getAttribute('href')).toBe('/events/new');
  fireEvent.click(dashboard.getByRole('button', { name: 'Retry events' }));
  expect(await dashboard.findByText('No upcoming events.')).toBeTruthy();
  expect(catalog).toHaveBeenCalledTimes(2);
});

function counts() {
  return Object.fromEntries(
    within(screen.getByRole('region', { name: 'Dashboard counts' })).getAllByRole('term')
      .map((term) => [term.textContent, term.nextElementSibling?.textContent]),
  );
}

it('Evently redesign T005 derives the four counts and next three events from the signed-in account', async () => {
  const fetchApi = openDashboard(
    async () => Response.json({ events }),
    async () => Response.json({ bookings: [{ status: 'confirmed' }, { status: 'cancelled' }, { status: 'confirmed' }] }),
  );

  expect(await screen.findByText('Welcome back, Nisha Rao')).toBeTruthy();
  const preview = await screen.findByRole('list', { name: 'Next upcoming events' });
  expect(within(preview).getAllByRole('heading').map((heading) => heading.textContent))
    .toEqual(events.slice(0, 3).map((event) => event.name));
  await waitFor(() => expect(counts()).toEqual({ 'Upcoming events': '4', 'My bookings': '3', Confirmed: '2', Cancelled: '1' }));
  expect(screen.getByRole('link', { name: 'View all events' }).getAttribute('href')).toBe('/events');
  expect(screen.getByRole('link', { name: 'My Bookings' }).getAttribute('href')).toBe('/bookings');
  expect(screen.queryByRole('link', { name: 'Manage events' })).toBeNull();
  expect(screen.queryByRole('link', { name: 'Add event' })).toBeNull();
  for (const resource of ['/api/events', '/api/bookings/me']) {
    expect(fetchApi).toHaveBeenCalledWith(`${base}${resource}`, expect.objectContaining({
      method: 'GET', headers: { Authorization: 'Bearer customer-token' },
    }));
  }
});

it('Evently redesign T005 leaves booking counts usable when the catalog fails and retries the catalog alone', async () => {
  const catalog = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockImplementation(async () => Response.json({ events: [] }));
  const history = vi.fn(async () => Response.json({ bookings: [] }));
  openDashboard(catalog, history);

  expect((await screen.findByRole('alert')).textContent).toBe('Unable to load events.');
  await waitFor(() => expect(counts()).toEqual({
    'Upcoming events': 'Unavailable', 'My bookings': '0', Confirmed: '0', Cancelled: '0',
  }));
  fireEvent.click(screen.getByRole('button', { name: 'Retry events' }));
  expect(await screen.findByText('No upcoming events.')).toBeTruthy();
  expect(counts()['Upcoming events']).toBe('0');
  expect(catalog).toHaveBeenCalledTimes(2);
  expect(history).toHaveBeenCalledOnce();
});

it('Evently redesign T005 keeps events visible while booking counts load or fail', async () => {
  let respond!: (response: Response) => void;
  const pending = new Promise<Response>((resolve) => { respond = resolve; });
  const catalog = vi.fn(async () => Response.json({ events }));
  const history = vi.fn().mockReturnValueOnce(pending)
    .mockImplementation(async () => Response.json({ bookings: [{ status: 'cancelled' }] }));
  openDashboard(catalog, history);

  expect(await screen.findByRole('list', { name: 'Next upcoming events' })).toBeTruthy();
  expect(counts()['My bookings']).toBe('Loading…');
  await act(async () => { respond(new Response(null, { status: 503 })); });
  expect((await screen.findByRole('alert')).textContent).toBe('Unable to load bookings.');
  expect(counts()['My bookings']).toBe('Unavailable');
  fireEvent.click(screen.getByRole('button', { name: 'Retry bookings' }));
  await waitFor(() => expect(counts()).toEqual({ 'Upcoming events': '4', 'My bookings': '1', Confirmed: '0', Cancelled: '1' }));
  expect(catalog).toHaveBeenCalledOnce();
});
