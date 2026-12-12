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

it('T008 applies all filters with local date boundaries and keeps edits in the draft', async () => {
  vi.stubEnv('TZ', 'America/New_York');
  const match = { ...event, id: 'matching-event', name: 'Evening Jazz' };
  const fetchApi = sessionFetch()
    .mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [match] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });

  const inputs = [
    ['Event name', ' Jazz '], ['Venue', ' Hall %_ '], ['Category', 'Music'],
    ['Start date', '2030-03-10'], ['End date', '2030-03-10'],
    ['Minimum price (INR)', '10.01'], ['Maximum price (INR)', '125.50'],
  ];
  for (const [label, value] of inputs) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  expect(fetchApi).toHaveBeenCalledTimes(3);
  expect(screen.getByRole('heading', { name: event.name })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  await screen.findByRole('heading', { name: match.name });
  expect(screen.queryByRole('heading', { name: event.name })).toBeNull();
  const [url, init] = fetchApi.mock.lastCall!;
  const searchUrl = new URL(url);
  expect(searchUrl.pathname).toBe('/api/events/search');
  expect(Object.fromEntries(searchUrl.searchParams)).toEqual({
    name: 'Jazz', venue: 'Hall %_', category: 'Music',
    startsFrom: '2030-03-10T00:00:00.000-05:00', startsTo: '2030-03-10T23:59:59.999-04:00',
    minPrice: '10.01', maxPrice: '125.50',
  });
  expect(init).toMatchObject({ headers: { Authorization: 'Bearer first-token' } });

  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Different draft' } });
  expect(fetchApi).toHaveBeenCalledTimes(4);
  expect(screen.getByRole('heading', { name: match.name })).toBeTruthy();
});

it('T008 clears draft filters and fetches the unfiltered catalog again', async () => {
  const match = { ...event, id: 'matching-event', name: 'Filtered event' };
  const fetchApi = sessionFetch()
    .mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [match] }))
    .mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  const name = screen.getByLabelText<HTMLInputElement>('Event name');
  fireEvent.change(name, { target: { value: 'Filtered' } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  await screen.findByRole('heading', { name: match.name });
  expect(new URL(fetchApi.mock.lastCall![0]).search).toBe('?name=Filtered');

  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  await screen.findByRole('heading', { name: event.name });
  expect(name.value).toBe('');
  expect(screen.queryByRole('heading', { name: match.name })).toBeNull();
  expect(fetchApi).toHaveBeenLastCalledWith(`${apiBase}/api/events`, expect.objectContaining({
    method: 'GET', headers: { Authorization: 'Bearer first-token' },
  }));
});

function deferResponse() {
  let resolve!: (value: Response) => void;
  const promise = new Promise<Response>((finish) => { resolve = finish; });
  return { promise, resolve };
}

function submitSearch(name: string) {
  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: name } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
}

it.each([
  ['empty', () => Response.json({ events: [] }), 'No upcoming events.'],
  ['error', () => new Response(null, { status: 500 }), 'Unable to load events.'],
] as const)('T009 shows loading and the %s state for the list', async (_state, response, message) => {
  const pending = deferResponse();
  const fetchApi = sessionFetch().mockReturnValueOnce(pending.promise);
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  expect(screen.getByText('Loading events…').getAttribute('role')).toBe('status');
  expect(screen.queryByText(message)).toBeNull();

  await act(async () => { pending.resolve(response()); await pending.promise; });
  expect(screen.queryByText('Loading events…')).toBeNull();
  expect(screen.getByText(message)).toBeTruthy();
  if (_state === 'error') expect(screen.getByRole('alert').textContent).toBe(message);
});

it.each([
  ['empty', () => Response.json({ events: [] }), 'No events match your filters.'],
  ['error', () => new Response(null, { status: 500 }), 'Unable to search events.'],
] as const)('T009 shows loading and the %s state for a filtered search', async (state, response, message) => {
  const pending = deferResponse();
  const fetchApi = sessionFetch()
    .mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockReturnValueOnce(pending.promise);
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  submitSearch('Jazz');
  expect(screen.getByText('Loading events…').getAttribute('role')).toBe('status');
  expect(screen.queryByRole('heading', { name: event.name })).toBeNull();

  await act(async () => { pending.resolve(response()); await pending.promise; });
  expect(screen.queryByText('Loading events…')).toBeNull();
  expect(screen.getByText(message).getAttribute('role')).toBe(state === 'error' ? 'alert' : 'status');
});

it('T009 keeps the newest search results when an older list or search settles late', async () => {
  const oldList = deferResponse();
  const oldSearch = deferResponse();
  const latest = deferResponse();
  const fetchApi = sessionFetch()
    .mockReturnValueOnce(oldList.promise)
    .mockReturnValueOnce(oldSearch.promise)
    .mockReturnValueOnce(latest.promise);
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  submitSearch('Old search');
  submitSearch('Latest search');

  expect(fetchApi.mock.calls[2][1].signal.aborted).toBe(true);
  expect(fetchApi.mock.calls[3][1].signal.aborted).toBe(true);
  const current = { ...event, name: 'Latest event' };
  await act(async () => { latest.resolve(Response.json({ events: [current] })); await latest.promise; });
  await act(async () => {
    oldList.resolve(Response.json({ events: [event] }));
    oldSearch.resolve(new Response(null, { status: 500 }));
    await Promise.all([oldList.promise, oldSearch.promise]);
  });
  expect(screen.getByRole('heading', { name: current.name })).toBeTruthy();
  expect(screen.queryByRole('heading', { name: event.name })).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
});
