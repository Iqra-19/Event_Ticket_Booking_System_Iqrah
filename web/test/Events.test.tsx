import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { Link, MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../src/App';
import EventDetailsForm from '../src/components/EventDetailsForm';
import { EventPermissionsProvider, useCanManageEvents } from '../src/context/EventPermissions';
import { localDateTime } from '../src/lib/eventDateTime';

const apiBase = 'http://api.example.test:4100';
const user = { id: 'fixture-user', name: 'Catalog Customer', email: 'customer@example.test', role: 'customer' };
const event = {
  id: 'fixture-event', eventCode: 'JAZZ-01', name: 'Jazz Night', venue: 'Concert Hall', category: 'Music',
  startsAt: '2030-06-20T13:30:00.000Z', ticketPrice: '125.50', availableSeats: 0,
};

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  window.sessionStorage.clear();
  vi.restoreAllMocks();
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
  return render(<MemoryRouter initialEntries={[path]}><App /><NavigationFixture /></MemoryRouter>);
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

function openManagement() {
  const navigation = within(screen.getByRole('navigation', { name: 'Main navigation' }));
  return fireEvent.click(navigation.getByRole('link', { name: 'Manage events' }));
}

async function openCreationFromManagement() {
  const link = await waitFor(() => within(screen.getByRole('main')).getByRole('link', { name: 'Add event' }));
  fireEvent.click(link);
}

function sessionFetch() {
  const login = vi.fn()
    .mockResolvedValueOnce(Response.json({ token: 'first-token', user }))
    .mockResolvedValueOnce(Response.json({ token: 'new-token', user }));
  const profile = vi.fn((_url: string, _init?: RequestInit) => Promise.resolve(Response.json({ user })));
  const catalog = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  const history = vi.fn(async () => Response.json({ bookings: [] }));
  const write = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  const fetchApi = (url: RequestInfo | URL, init?: RequestInit) => {
    const address = String(url);
    switch (new URL(address).pathname) {
      case '/api/health': return Promise.resolve(Response.json({ status: 'ok' }));
      case '/api/auth/login': return login();
      case '/api/auth/me': return profile(address, init);
      case '/api/bookings/me':
        return screen.queryByLabelText('Current route')?.textContent === '/events'
          ? history() : Promise.resolve(Response.json({ bookings: [] }));
      case '/api/events':
        if (init?.method === 'POST') return write(address, init);
        if (screen.queryByLabelText('Current route')?.textContent === '/dashboard') {
          return Promise.resolve(Response.json({ events: [] }));
        }
        return catalog(address, init);
      default: return init?.method && init.method !== 'GET' ? write(address, init) : catalog(address, init);
    }
  };
  return { fetchApi, profile, catalog, history, write };
}

it('Evently redesign T008 steps quantities and keeps large INR estimates exact', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({
    events: [{ ...event, availableSeats: 2_147_483_647, ticketPrice: '21474836.47' }],
  }));
  openApp('/events', fetchApi);
  fireEvent.click(await screen.findByRole('button', { name: `Book ${event.name}` }));

  const panel = within(screen.getByRole('region', { name: 'Book tickets' }));
  const less = panel.getByRole<HTMLButtonElement>('button', { name: 'Decrease tickets' });
  const more = panel.getByRole<HTMLButtonElement>('button', { name: 'Increase tickets' });
  const quantity = panel.getByRole<HTMLInputElement>('spinbutton', { name: 'Tickets' });
  expect(less.disabled).toBe(true);
  fireEvent.click(more);
  expect(quantity.value).toBe('2');
  fireEvent.click(less);
  expect(quantity.value).toBe('1');
  fireEvent.change(quantity, { target: { value: '2147483647' } });
  expect(more.disabled).toBe(true);
  const estimate = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' })
    .formatToParts(46_116_860_141_324_206n).map((part) => part.type === 'fraction' ? '09' : part.value).join('');
  expect(panel.getByText(`Estimated total: ${estimate}`)).toBeTruthy();
});

it('Evently redesign T008 retains the booked event and refreshes three history rows after success', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, catalog, history, write } = sessionFetch();
  const receipt = (name: string, index: number) => ({
    id: String(index), eventName: name, venue: event.venue, startsAt: event.startsAt, tickets: 1,
    totalPrice: '125.50', bookedAt: '2026-12-12T10:00:00Z', status: 'confirmed',
  });
  const past = ['First reservation', 'Second reservation', 'Third reservation', 'Fourth reservation'].map(receipt);
  history.mockResolvedValueOnce(Response.json({ bookings: past }))
    .mockResolvedValueOnce(Response.json({ bookings: [receipt(event.name, 4), ...past] }));
  catalog.mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }))
    .mockResolvedValueOnce(Response.json({ events: [] }));
  const pending = deferResponse();
  write.mockReturnValueOnce(pending.promise);
  openApp('/events', fetchApi);
  fireEvent.click(await screen.findByRole('button', { name: `Book ${event.name}` }));

  const panel = within(screen.getByRole('region', { name: 'Book tickets' }));
  const preview = await screen.findByRole('list', { name: 'Recent bookings' });
  expect(within(preview).getAllByRole('heading').map((heading) => heading.textContent)).toEqual(past.slice(0, 3).map((row) => row.eventName));
  fireEvent.click(panel.getByRole('button', { name: 'Confirm booking' }));
  submitSearch('Another event');
  expect(await screen.findByText('No events match your filters.')).toBeTruthy();
  await act(async () => { pending.resolve(Response.json({ booking: { totalPrice: '130.00' }, availableSeats: 4 }, { status: 201 })); });

  const refreshed = await screen.findByRole('list', { name: 'Recent bookings' });
  expect(within(refreshed).getAllByRole('heading').map((heading) => heading.textContent))
    .toEqual([event.name, 'First reservation', 'Second reservation']);
  expect(panel.getByText(event.name)).toBeTruthy();
  expect(panel.getByText(/Booking confirmed/)).toBeTruthy();
  expect(panel.getByText('4 seats available after booking.')).toBeTruthy();
  expect(panel.getByRole('link', { name: 'View My Bookings' }).getAttribute('href')).toBe('/bookings');
  expect(history).toHaveBeenCalledTimes(2);
});

it('Evently redesign T008 keeps booking usable when recent history fails and restores focus on dismissal', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, catalog, history, write } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }))
    .mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }));
  history.mockResolvedValueOnce(new Response(null, { status: 503 }));
  openApp('/events', fetchApi);
  await screen.findByRole('button', { name: `Book ${event.name}` });
  submitSearch('Jazz');
  const trigger = await screen.findByRole('button', { name: `Book ${event.name}` });
  fireEvent.click(trigger);
  expect(await screen.findByText('Unable to load recent bookings.')).toBeTruthy();
  const panel = within(screen.getByRole('region', { name: 'Book tickets' }));
  expect(panel.getByRole('button', { name: 'Confirm booking' })).toHaveProperty('disabled', false);
  expect(panel.getByRole('link', { name: 'View My Bookings' }).getAttribute('href')).toBe('/bookings');
  fireEvent.keyDown(panel.getByRole('button', { name: 'Cancel' }), { key: 'Escape' });

  expect(screen.queryByRole('region', { name: 'Book tickets' })).toBeNull();
  expect(document.activeElement).toBe(trigger);
  expect(screen.getByLabelText('Event name')).toHaveProperty('value', 'Jazz');
  expect(catalog).toHaveBeenCalledTimes(2);
  expect(write).not.toHaveBeenCalled();
});

it('Evently redesign T008 blocks confirmation while the panel stays open at the event start', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(Date.parse(event.startsAt) - 50);
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, catalog, write } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }));
  await act(async () => { openApp('/events', fetchApi); });
  fireEvent.click(screen.getByRole('button', { name: `Book ${event.name}` }));
  const panel = within(screen.getByRole('region', { name: 'Book tickets' }));
  const confirm = panel.getByRole<HTMLButtonElement>('button', { name: 'Confirm booking' });
  expect(confirm.disabled).toBe(false);
  await act(async () => { vi.advanceTimersByTime(50); });
  expect(confirm.disabled).toBe(true);
  expect(panel.getByText('This event has started.')).toBeTruthy();
  fireEvent.submit(confirm.form!);
  expect(write).not.toHaveBeenCalled();
});

it('T005 renders all catalog fields from the authenticated event list', async () => {
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();

  expect(await screen.findByRole('heading', { name: event.name })).toBeTruthy();
  expect(screen.getByLabelText('Current route').textContent).toBe('/events');
  expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events`, expect.objectContaining({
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

it('Story 5 T009 confirms a booking with the API total and updates event availability', async () => {
  const { fetchApi, catalog, write } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }));
  write.mockResolvedValueOnce(Response.json({
    booking: {
      id: 'fixture-booking', userId: user.id, eventId: event.id, tickets: 2,
      unitPrice: '131.75', totalPrice: '263.50', bookedAt: '2026-12-12T10:00:00Z', status: 'confirmed',
    },
    availableSeats: 3,
  }, { status: 201 }));

  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  const card = within(await screen.findByRole('listitem'));
  expect(card.getByText('5 available')).toBeTruthy();
  fireEvent.click(card.getByRole('button', { name: `Book ${event.name}` }));
  const panel = within(screen.getByRole('region', { name: 'Book tickets' }));
  fireEvent.change(panel.getByLabelText('Tickets'), { target: { value: '2' } });
  fireEvent.click(panel.getByRole('button', { name: 'Confirm booking' }));

  const formattedTotal = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(263.5);
  expect(await panel.findByText(`Booking confirmed. Total: ${formattedTotal}`)).toBeTruthy();
  expect(card.getByText('3 available')).toBeTruthy();
  expect(write).toHaveBeenCalledExactlyOnceWith(`${apiBase}/api/events/${event.id}/book`, expect.objectContaining({
    method: 'POST',
    headers: { Authorization: 'Bearer first-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ tickets: 2 }),
  }));
});

it('Story 5 T010 disables Book for sold-out events and when a start is reached', async () => {
  const { fetchApi, catalog } = sessionFetch();
  const start = new Date(event.startsAt).getTime();
  catalog.mockResolvedValueOnce(Response.json({ events: [
    { ...event, availableSeats: 5 },
    { ...event, id: 'sold-out', name: 'Sold-out Jazz', availableSeats: 0 },
    { ...event, id: 'started', name: 'Past Jazz', startsAt: new Date(start - 100).toISOString(), availableSeats: 5 },
  ] }));
  openApp('/login', fetchApi);
  await signIn();
  vi.useFakeTimers();
  vi.setSystemTime(start - 50);
  await act(async () => { openCatalog(); });
  const book = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name: `Book ${name}` });
  expect(book('Sold-out Jazz').disabled).toBe(true);
  expect(book('Past Jazz').disabled).toBe(true);
  expect(book(event.name).disabled).toBe(false);
  await act(async () => { vi.advanceTimersByTime(50); });
  expect(book(event.name).disabled).toBe(true);
});

it('Story 5 T010 validates quantity and estimates the total from the catalog price', async () => {
  const { fetchApi, catalog, write } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  const card = within(await screen.findByRole('listitem'));
  fireEvent.click(card.getByRole('button', { name: `Book ${event.name}` }));
  const panel = within(screen.getByRole('region', { name: 'Book tickets' }));
  const quantity = panel.getByLabelText('Tickets');
  const confirm = panel.getByRole<HTMLButtonElement>('button', { name: 'Confirm booking' });
  for (const value of ['', '0', '-1', '1.5', '6']) {
    fireEvent.change(quantity, { target: { value } });
    expect(confirm.disabled, value).toBe(true);
    fireEvent.submit(confirm.form!);
  }
  expect(write).not.toHaveBeenCalled();
  fireEvent.change(quantity, { target: { value: '2' } });
  expect(confirm.disabled).toBe(false);
  const estimate = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(251);
  expect(panel.getByText(`Estimated total: ${estimate}`)).toBeTruthy();
});

it('Story 5 T010 prevents repeat submissions while a booking is pending', async () => {
  const pending = deferResponse();
  const { fetchApi, catalog, write } = sessionFetch();
  catalog
    .mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }))
    .mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }));
  write.mockReturnValueOnce(pending.promise);
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  const bookButton = () => screen.getByRole<HTMLButtonElement>('button', { name: `Book ${event.name}` });
  await screen.findByRole('heading', { name: event.name });
  fireEvent.click(bookButton());
  const confirm = screen.getByRole<HTMLButtonElement>('button', { name: 'Confirm booking' });
  fireEvent.click(confirm);
  expect(confirm.disabled).toBe(true);
  fireEvent.submit(confirm.form!);
  expect(write).toHaveBeenCalledTimes(1);

  submitSearch('Jazz');
  await screen.findByRole('heading', { name: event.name });
  expect(bookButton().disabled).toBe(true);
  fireEvent.click(bookButton());
  expect(write).toHaveBeenCalledTimes(1);
  await act(async () => {
    pending.resolve(Response.json({ booking: { totalPrice: '125.50' }, availableSeats: 4 }, { status: 201 }));
    await pending.promise;
  });
  expect(bookButton().disabled).toBe(false);
});

it.each([[4, 2], [1, 5], [0, 6], [5, 1]])('T008 blocks %i + %i before submitting', async (held, requested) => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, catalog, history, write } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 20 }] }));
  const booking = {
    eventId: event.id, eventName: event.name, venue: event.venue, startsAt: event.startsAt,
    bookedAt: '2026-12-12T10:00:00Z', tickets: 1, totalPrice: '125.50', status: 'confirmed',
  };
  history.mockResolvedValueOnce(Response.json({ bookings: [
    { ...booking, id: 'other', eventId: 'another' },
    { ...booking, id: 'cancelled', status: 'cancelled' },
    ...Array.from({ length: held }, (_, i) => ({ ...booking, id: String(i) })),
  ] }));
  openApp('/events', fetchApi);
  fireEvent.click(await screen.findByRole('button', { name: `Book ${event.name}` }));
  await screen.findByRole('list', { name: 'Recent bookings' });
  const panel = within(screen.getByRole('region', { name: 'Book tickets' }));
  const quantity = panel.getByLabelText('Tickets');
  const confirm = panel.getByRole('button', { name: 'Confirm booking' });
  fireEvent.change(quantity, { target: { value: String(requested) } });
  expect(confirm).toHaveProperty('disabled', true);
  expect(panel.getByRole('alert').textContent).toContain('5 tickets per event');
  expect(panel.getByRole('alert').textContent).toContain(
    held === 5 ? 'You have reached this limit.' : `You can book ${5 - held} more.`,
  );
  fireEvent.submit(confirm.closest('form')!);
  expect(write).not.toHaveBeenCalled();
  if (held < 5) {
    fireEvent.change(quantity, { target: { value: String(5 - held) } });
    expect(panel.queryByRole('alert')).toBeNull();
    expect(confirm).toHaveProperty('disabled', false);
  }
});

it('T006 announces the booking limit without a receipt and accepts a corrected quantity', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, catalog, write } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 20 }] }));
  const message = 'You can book a maximum of 5 tickets per event.';
  write.mockResolvedValueOnce(Response.json({ error: { code: 'BOOKING_LIMIT_EXCEEDED', message } }, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ booking: { totalPrice: '251.00' }, availableSeats: 18 }, { status: 201 }));

  openApp('/events', fetchApi);
  fireEvent.click(await screen.findByRole('button', { name: `Book ${event.name}` }));
  const panel = within(screen.getByRole('region', { name: 'Book tickets' }));
  const quantity = panel.getByLabelText('Tickets');
  const confirm = panel.getByRole('button', { name: 'Confirm booking' });
  fireEvent.change(quantity, { target: { value: '3' } });
  fireEvent.click(confirm);
  expect((await panel.findByRole('alert')).textContent).toBe(message);
  expect(panel.queryByText(/Booking confirmed/)).toBeNull();

  fireEvent.change(quantity, { target: { value: '2' } });
  fireEvent.click(confirm);
  expect(await panel.findByText(/Booking confirmed/)).toBeTruthy();
  expect(write.mock.calls[1][1]).toMatchObject({ body: JSON.stringify({ tickets: 2 }) });
  expect(panel.queryByRole('alert')).toBeNull();
});

it('Story 5 T010 shows the seat conflict and refreshes the applied search', async () => {
  const { fetchApi, catalog, write } = sessionFetch();
  catalog
    .mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }))
    .mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }))
    .mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 1 }] }));
  const message = 'The event does not have enough available seats.';
  write.mockResolvedValueOnce(Response.json({ error: { code: 'INSUFFICIENT_SEATS', message } }, { status: 409 }));

  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  submitSearch('Jazz');
  const card = within((await screen.findByRole('heading', { name: event.name })).closest('li')!);
  fireEvent.click(card.getByRole('button', { name: `Book ${event.name}` }));
  const panel = within(screen.getByRole('region', { name: 'Book tickets' }));
  fireEvent.change(panel.getByLabelText('Tickets'), { target: { value: '2' } });
  fireEvent.click(panel.getByRole('button', { name: 'Confirm booking' }));

  expect((await screen.findByRole('alert')).textContent).toBe(message);
  expect(await screen.findByText('1 available')).toBeTruthy();
  expect(panel.getByRole('button', { name: 'Confirm booking' })).toHaveProperty('disabled', true);
  expect(panel.getByLabelText('Tickets')).toHaveProperty('value', '2');
  fireEvent.change(panel.getByLabelText('Tickets'), { target: { value: '1' } });
  expect(panel.getByRole('button', { name: 'Confirm booking' })).toHaveProperty('disabled', false);
  expect(catalog).toHaveBeenCalledTimes(3);
  expect(catalog.mock.calls[2][0]).toBe(catalog.mock.calls[1][0]);
  expect(catalog.mock.calls[2][0]).toBe(`${apiBase}/api/events/search?name=Jazz`);
});

it('Story 5 T010 ignores a catalog response superseded by a successful booking', async () => {
  const search = deferResponse();
  const booking = deferResponse();
  const { fetchApi, catalog, write } = sessionFetch();
  catalog
    .mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }))
    .mockReturnValueOnce(search.promise)
    .mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 3 }] }));
  write.mockReturnValueOnce(booking.promise);
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  fireEvent.click(screen.getByRole('button', { name: `Book ${event.name}` }));
  fireEvent.change(screen.getByLabelText('Tickets'), { target: { value: '2' } });
  fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
  submitSearch('Jazz');
  expect(catalog).toHaveBeenCalledTimes(2);

  await act(async () => {
    booking.resolve(Response.json({ booking: { totalPrice: '251.00' }, availableSeats: 3 }, { status: 201 }));
    await booking.promise;
  });
  expect(catalog.mock.calls[1][1]?.signal?.aborted).toBe(true);
  expect(catalog.mock.calls[2][0]).toBe(catalog.mock.calls[1][0]);
  expect(await screen.findByText('3 available')).toBeTruthy();
  expect(screen.getByText(/Booking confirmed/)).toBeTruthy();
  await act(async () => {
    search.resolve(Response.json({ events: [{ ...event, availableSeats: 5 }] }));
    await search.promise;
  });
  expect(screen.getByText('3 available')).toBeTruthy();
  expect(screen.queryByText('5 available')).toBeNull();
});

it('Story 5 T010 confirms a booking when the current filter hides its card', async () => {
  const booking = deferResponse();
  const { fetchApi, catalog, write } = sessionFetch();
  catalog
    .mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 5 }] }))
    .mockResolvedValueOnce(Response.json({ events: [] }));
  write.mockReturnValueOnce(booking.promise);
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  fireEvent.click(screen.getByRole('button', { name: `Book ${event.name}` }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
  submitSearch('Something else');
  expect(await screen.findByText('No events match your filters.')).toBeTruthy();
  await act(async () => {
    booking.resolve(Response.json({ booking: { totalPrice: '125.50' }, availableSeats: 4 }, { status: 201 }));
    await booking.promise;
  });
  expect(screen.getByText(/Booking confirmed/)).toBeTruthy();
  expect(screen.queryByRole('heading', { name: event.name })).toBeNull();
});

it.each(['current', 'superseded'] as const)('Story 5 T010 handles a 401 for the %s booking session', async (session) => {
  const booking = deferResponse();
  const { fetchApi, catalog, write } = sessionFetch();
  catalog.mockImplementation(() => Promise.resolve(Response.json({ events: [{ ...event, availableSeats: 5 }] })));
  write.mockReturnValueOnce(booking.promise);

  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  fireEvent.click(screen.getByRole('button', { name: `Book ${event.name}` }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm booking' }));
  if (session === 'superseded') {
    fireEvent.click(screen.getByRole('link', { name: 'Visit dashboard' }));
    await screen.findByText(user.name);
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));
    await signIn();
    openCatalog();
    await screen.findByRole('heading', { name: event.name });
  }
  await act(async () => {
    booking.resolve(new Response(null, { status: 401 }));
    await booking.promise;
  });
  if (session === 'current') {
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(screen.getByLabelText('Current route').textContent).toBe('/login');
  } else {
    expect(screen.getByLabelText('Current route').textContent).toBe('/events');
    expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events`, expect.objectContaining({
      headers: { Authorization: 'Bearer new-token' },
    }));
    expect(screen.getByText('5 available')).toBeTruthy();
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
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(new Response(null, { status: 401 }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Visit dashboard' }));
  expect(screen.getByLabelText('Current route').textContent).toBe('/login');
  expect(catalog).toHaveBeenCalledOnce();
});

it('T005 preserves the latest session when an old events request returns 401', async () => {
  let respond!: (response: Response) => void;
  const oldCatalog = new Promise<Response>((resolve) => { respond = resolve; });
  const { fetchApi, catalog } = sessionFetch();
  catalog
    .mockReturnValueOnce(oldCatalog)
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
  expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events`, expect.objectContaining({
    headers: { Authorization: 'Bearer new-token' },
  }));
});

it('T008 applies all filters with local date boundaries and keeps edits in the draft', async () => {
  vi.stubEnv('TZ', 'America/New_York');
  const match = { ...event, id: 'matching-event', name: 'Evening Jazz' };
  const { fetchApi, catalog } = sessionFetch();
  catalog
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
  expect(catalog).toHaveBeenCalledOnce();
  expect(screen.getByRole('heading', { name: event.name })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));
  await screen.findByRole('heading', { name: match.name });
  expect(screen.queryByRole('heading', { name: event.name })).toBeNull();
  const [url, init] = catalog.mock.lastCall!;
  const searchUrl = new URL(url);
  expect(searchUrl.pathname).toBe('/api/events/search');
  expect(Object.fromEntries(searchUrl.searchParams)).toEqual({
    name: 'Jazz', venue: 'Hall %_', category: 'Music',
    startsFrom: '2030-03-10T00:00:00.000-05:00', startsTo: '2030-03-10T23:59:59.999-04:00',
    minPrice: '10.01', maxPrice: '125.50',
  });
  expect(init).toMatchObject({ headers: { Authorization: 'Bearer first-token' } });

  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Different draft' } });
  expect(catalog).toHaveBeenCalledTimes(2);
  expect(screen.getByRole('heading', { name: match.name })).toBeTruthy();
});

it('T008 clears draft filters and fetches the unfiltered catalog again', async () => {
  const match = { ...event, id: 'matching-event', name: 'Filtered event' };
  const { fetchApi, catalog } = sessionFetch();
  catalog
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
  expect(new URL(catalog.mock.lastCall![0]).search).toBe('?name=Filtered');

  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  await screen.findByRole('heading', { name: event.name });
  expect(name.value).toBe('');
  expect(screen.queryByRole('heading', { name: match.name })).toBeNull();
  expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events`, expect.objectContaining({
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

it('Evently redesign T003 retries the applied search and shows its result count', async () => {
  const match = { ...event, id: 'search-match', name: 'Evening Jazz' };
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ events: [match] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  submitSearch('Jazz');

  expect((await screen.findByRole('alert')).textContent).toBe('Unable to search events.');
  fireEvent.change(screen.getByLabelText('Event name'), { target: { value: 'Unapplied draft' } });
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

  expect(await screen.findByRole('heading', { name: match.name })).toBeTruthy();
  expect(screen.getByText('1 event found')).toBeTruthy();
  expect(screen.getByText('Soonest first')).toBeTruthy();
  expect(new URL(catalog.mock.lastCall![0]).searchParams.get('name')).toBe('Jazz');
});

it('Evently redesign T003 identifies invalid ranges and preserves the filter fields', async () => {
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] })).mockResolvedValueOnce(Response.json({
    error: { code: 'VALIDATION_ERROR', message: 'The minimum price must be at or below the maximum price.' },
  }, { status: 400 }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  fireEvent.change(screen.getByLabelText('Minimum price (INR)'), { target: { value: '500' } });
  fireEvent.change(screen.getByLabelText('Maximum price (INR)'), { target: { value: '200' } });
  fireEvent.click(screen.getByRole('button', { name: 'Apply filters' }));

  expect(await screen.findByText('The minimum price must be at or below the maximum price.')).toBeTruthy();
  expect(screen.getByLabelText('Minimum price (INR)')).toHaveProperty('value', '500');
  expect(screen.getByLabelText('Maximum price (INR)')).toHaveProperty('value', '200');
});

it('Evently redesign T003 shows a fallback for unfamiliar categories and clears empty searches', async () => {
  const unknown = { ...event, category: 'An unfamiliar category' };
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [unknown] }))
    .mockResolvedValueOnce(Response.json({ events: [] }))
    .mockResolvedValueOnce(Response.json({ events: [unknown] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();

  const card = (await screen.findByRole('heading', { name: event.name })).closest('li')!;
  expect(within(card).getByTestId('event-artwork')).toBeTruthy();
  expect(within(card).getByText(unknown.category)).toBeTruthy();
  expect(within(card).getByText('Sold out')).toBeTruthy();
  expect(within(card).getByRole<HTMLButtonElement>('button', { name: `Book ${event.name}` }).disabled).toBe(true);

  submitSearch('Unmatched');
  expect(await screen.findByText('No events match your filters.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
  expect(await screen.findByRole('heading', { name: event.name })).toBeTruthy();
  expect(screen.getByLabelText('Event name')).toHaveProperty('value', '');
  expect(new URL(catalog.mock.lastCall![0]).pathname).toBe('/api/events');
});

it.each([
  ['empty', () => Response.json({ events: [] }), 'No upcoming events.'],
  ['error', () => new Response(null, { status: 500 }), 'Unable to load events.'],
] as const)('T009 shows loading and the %s state for the list', async (_state, response, message) => {
  const pending = deferResponse();
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockReturnValueOnce(pending.promise);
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
  const { fetchApi, catalog } = sessionFetch();
  catalog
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
  const { fetchApi, catalog } = sessionFetch();
  catalog
    .mockReturnValueOnce(oldList.promise)
    .mockReturnValueOnce(oldSearch.promise)
    .mockReturnValueOnce(latest.promise);
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  submitSearch('Old search');
  submitSearch('Latest search');

  expect(catalog.mock.calls[0][1]?.signal?.aborted).toBe(true);
  expect(catalog.mock.calls[1][1]?.signal?.aborted).toBe(true);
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

it('T013 requests the current profile when the events screen mounts', async () => {
  const { fetchApi, profile, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  expect(profile).toHaveBeenCalledOnce();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  expect(profile).toHaveBeenCalledTimes(2);
  expect(profile).toHaveBeenLastCalledWith(`${apiBase}/api/auth/me`, expect.objectContaining({
    method: 'GET', headers: { Authorization: 'Bearer first-token' },
  }));
});

function PermissionProbe() {
  return <output aria-label="Event admin capability">{String(useCanManageEvents())}</output>;
}

it.each(['admin', 'customer'] as const)('T013 stays disabled while pending and resolves the %s profile', async (role) => {
  const pending = deferResponse();
  const fetchApi = vi.fn().mockReturnValue(pending.promise);
  vi.stubEnv('VITE_API_BASE_URL', apiBase);
  vi.stubGlobal('fetch', fetchApi);
  render(<EventPermissionsProvider token="profile-token" onUnauthorized={vi.fn()}><PermissionProbe /></EventPermissionsProvider>);
  const capability = screen.getByLabelText('Event admin capability');
  expect(capability.textContent).toBe('false');

  await act(async () => { pending.resolve(Response.json({ user: { ...user, role } })); await pending.promise; });
  expect(capability.textContent).toBe(String(role === 'admin'));
});

it.each([200, 401])('T013 ignores a superseded profile response with status %s after the token changes', async (status) => {
  const oldProfile = deferResponse();
  const currentProfile = deferResponse();
  const onUnauthorized = vi.fn();
  const fetchApi = vi.fn().mockReturnValueOnce(oldProfile.promise).mockReturnValueOnce(currentProfile.promise);
  vi.stubEnv('VITE_API_BASE_URL', apiBase);
  vi.stubGlobal('fetch', fetchApi);
  const permissions = (token: string) => (
    <EventPermissionsProvider token={token} onUnauthorized={onUnauthorized}><PermissionProbe /></EventPermissionsProvider>
  );
  const { rerender } = render(permissions('old-token'));
  rerender(permissions('new-token'));
  await act(async () => {
    currentProfile.resolve(Response.json({ user }));
    await currentProfile.promise;
    oldProfile.resolve(status === 200 ? Response.json({ user: { ...user, role: 'admin' } }) : new Response(null, { status }));
    await oldProfile.promise;
  });

  expect(screen.getByLabelText('Event admin capability').textContent).toBe('false');
  expect(onUnauthorized).not.toHaveBeenCalled();
  expect(fetchApi).toHaveBeenCalledTimes(2);
  expect(fetchApi.mock.calls[0][1].signal.aborted).toBe(true);
  expect(fetchApi).toHaveBeenLastCalledWith(`${apiBase}/api/auth/me`, expect.objectContaining({
    headers: { Authorization: 'Bearer new-token' },
  }));
});

it('T013 reports a current unauthorized profile and leaves admin capability disabled', async () => {
  const onUnauthorized = vi.fn();
  vi.stubEnv('VITE_API_BASE_URL', apiBase);
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
  await act(async () => {
    render(<EventPermissionsProvider token="current-token" onUnauthorized={onUnauthorized}><PermissionProbe /></EventPermissionsProvider>);
  });
  expect(onUnauthorized).toHaveBeenCalledExactlyOnceWith('current-token');
  expect(screen.getByLabelText('Event admin capability').textContent).toBe('false');
});

const eventDraft = {
  eventCode: 'MUSIC-02', name: 'Evening concert', venue: 'Main hall', category: 'Music', ticketPrice: '210.50',
};

function fillNewEvent(form: ReturnType<typeof within>) {
  for (const [label, value] of [
    ['Event code', eventDraft.eventCode], ['Event name', eventDraft.name], ['Venue', eventDraft.venue],
    ['Category', eventDraft.category], ['Start date and time', '2030-06-21T19:30'],
    ['Ticket price (INR)', eventDraft.ticketPrice], ['Initial seats', '12'],
  ]) {
    fireEvent.change(form.getByLabelText(label), { target: { value } });
  }
}

function eventAdminFetch() {
  const mocks = sessionFetch();
  mocks.profile.mockImplementation(async () => Response.json({ user: { ...user, role: 'admin' } }));
  return mocks;
}

it('Evently redesign T006 redirects a signed-out visit to management before requesting data', async () => {
  const { fetchApi, profile, catalog } = sessionFetch();
  openApp('/events/manage', fetchApi);
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(profile).not.toHaveBeenCalled();
  expect(catalog).not.toHaveBeenCalled();
});

it('Evently redesign T006 denies a customer entry and leaves discovery and booking available', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [{ ...event, availableSeats: 2 }] }));
  openApp('/events/manage', fetchApi);

  expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeTruthy();
  expect(screen.queryByRole('link', { name: 'Manage events' })).toBeNull();
  expect(catalog).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('link', { name: 'Back to events' }));
  expect(await screen.findByRole('button', { name: `Book ${event.name}` })).toHaveProperty('disabled', false);
  expect(screen.queryByRole('button', { name: `Edit ${event.name}` })).toBeNull();
});

it('Evently redesign T006 verifies the admin before showing the catalog and its row actions', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, profile, catalog } = eventAdminFetch();
  const pendingProfile = deferResponse();
  const pendingCatalog = deferResponse();
  profile.mockReturnValueOnce(pendingProfile.promise);
  catalog.mockReturnValueOnce(pendingCatalog.promise)
    .mockImplementation(async () => Response.json({ events: [] }));
  openApp('/events/manage', fetchApi);

  expect(screen.getByText('Checking event permissions…')).toBeTruthy();
  expect(catalog).not.toHaveBeenCalled();
  await act(async () => { pendingProfile.resolve(Response.json({ user: { ...user, role: 'admin' } })); });
  expect(screen.getByText('Loading events…')).toBeTruthy();
  await act(async () => { pendingCatalog.resolve(Response.json({ events: [event] })); });
  const table = within(await screen.findByRole('table', { name: 'Upcoming events' }));
  expect(table.getByRole('columnheader', { name: 'Actions' })).toBeTruthy();
  expect(table.getByText(event.eventCode)).toBeTruthy();
  expect(table.getByText(event.venue)).toBeTruthy();
  expect(table.getByRole('button', { name: `Add seats to ${event.name}` })).toBeTruthy();
  expect(table.getByRole('button', { name: `Delete ${event.name}` })).toBeTruthy();
  expect(table.queryByRole('button', { name: /^Book / })).toBeNull();

  submitSearch('Unmatched');
  expect(await screen.findByText('No events match your filters.')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'Clear all filters' }));
  expect(await screen.findByText('No upcoming events.')).toBeTruthy();
});

it('Evently redesign T006 retries a failed profile check before loading the catalog', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, profile, catalog } = eventAdminFetch();
  profile.mockResolvedValueOnce(new Response(null, { status: 503 }));
  catalog.mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/events/manage', fetchApi);

  expect((await screen.findByRole('alert')).textContent).toBe('Unable to verify event permissions.');
  expect(catalog).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry profile' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Unable to load events.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByRole('table', { name: 'Upcoming events' })).toBeTruthy();
});

it('Evently redesign T006 removes admin navigation after a rejected write and keeps the session', async () => {
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  write.mockResolvedValueOnce(new Response(null, { status: 403 }));
  openApp('/events/manage', fetchApi);

  const navigation = within(await screen.findByRole('navigation', { name: 'Main navigation' }));
  fireEvent.click(await screen.findByRole('button', { name: `Delete ${event.name}` }));
  expect(navigation.getByRole('link', { name: 'Manage events' })).toBeTruthy();
  fireEvent.click(within(screen.getByRole('form', { name: 'Delete event' })).getByRole('button', { name: 'Delete event' }));

  expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeTruthy();
  expect(navigation.queryByRole('link', { name: 'Manage events' })).toBeNull();
  expect(navigation.queryByRole('link', { name: 'Add event' })).toBeNull();
  expect(window.sessionStorage.getItem('event-ticket-booking.access-token')).toBe('first-token');
  expect(write).toHaveBeenCalledOnce();
});

it('T014 T018 T021 creates an event at minute precision and refreshes the applied search', async () => {
  vi.stubEnv('TZ', 'Asia/Kolkata');
  const created = { ...event, ...eventDraft, id: 'created-event', availableSeats: 12 };
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [created] }));
  write.mockResolvedValueOnce(Response.json({ event: created }, { status: 201 }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  await screen.findByRole('heading', { name: event.name });
  submitSearch('Music');
  await screen.findByRole('heading', { name: event.name });
  await openCreationFromManagement();
  expect(screen.getByLabelText('Current route').textContent).toBe('/events/new');
  expect(await screen.findByRole('heading', { name: 'Add event' })).toBeTruthy();
  const form = within(screen.getByRole('form', { name: 'Create event' }));
  fillNewEvent(form);
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));

  await screen.findByRole('heading', { name: created.name });
  expect(write).toHaveBeenCalledExactlyOnceWith(`${apiBase}/api/events`, expect.objectContaining({
    method: 'POST', headers: { Authorization: 'Bearer first-token', 'Content-Type': 'application/json' },
  }));
  expect(JSON.parse(String(write.mock.calls[0][1]?.body))).toEqual({
    ...eventDraft, startsAt: '2030-06-21T19:30+05:30', availableSeats: 12,
  });
  expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events/search?name=Music`, expect.anything());
  expect(screen.getByLabelText('Current route').textContent).toBe('/events/manage');
  expect(screen.getByText('Event created.')).toBeTruthy();
  expect(screen.getByLabelText<HTMLInputElement>('Event name').value).toBe('Music');
  expect(screen.queryByRole('form', { name: 'Create event' })).toBeNull();
});

it('T014 edits through the same form and omits availability from the request', async () => {
  vi.stubEnv('TZ', 'Asia/Kolkata');
  const edited = { ...event, name: 'New event name' };
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [edited] }));
  write.mockResolvedValueOnce(Response.json({ event: edited }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  fireEvent.click(await screen.findByRole('button', { name: `Edit ${event.name}` }));

  const form = within(screen.getByRole('form', { name: 'Edit event' }));
  expect(form.getByLabelText<HTMLInputElement>('Event code').value).toBe(event.eventCode);
  expect(form.getByLabelText<HTMLInputElement>('Ticket price (INR)').value).toBe(event.ticketPrice);
  expect(form.queryByLabelText('Initial seats')).toBeNull();
  fireEvent.change(form.getByLabelText('Event name'), { target: { value: edited.name } });
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));

  await screen.findByRole('heading', { name: edited.name });
  expect(write).toHaveBeenCalledExactlyOnceWith(`${apiBase}/api/events/${event.id}`, expect.objectContaining({
    method: 'PUT', headers: { Authorization: 'Bearer first-token', 'Content-Type': 'application/json' },
  }));
  expect(JSON.parse(String(write.mock.calls[0][1]?.body))).toEqual({
    eventCode: event.eventCode, name: edited.name, venue: event.venue, category: event.category,
    startsAt: '2030-06-20T19:00:00.000+05:30', ticketPrice: '125.50',
  });
  expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events`, expect.anything());
});

it('T014 T018 validates the form and retains inputs on the creation page after a failed save', async () => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  write.mockResolvedValueOnce(Response.json({
    error: { code: 'EVENT_CODE_EXISTS', message: 'That event code is already in use.' },
  }, { status: 409 }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  await openCreationFromManagement();
  const form = within(await screen.findByRole('form', { name: 'Create event' }));
  fillNewEvent(form);
  fireEvent.change(form.getByLabelText('Initial seats'), { target: { value: '-1' } });
  fireEvent.change(form.getByLabelText('Ticket price (INR)'), { target: { value: '1.005' } });
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  expect(await form.findByText('Enter a nonnegative whole seat count.')).toBeTruthy();
  expect(form.getByText('Enter an INR amount with up to two decimal places.')).toBeTruthy();
  expect(write).not.toHaveBeenCalled();

  fireEvent.change(form.getByLabelText('Initial seats'), { target: { value: '12' } });
  fireEvent.change(form.getByLabelText('Ticket price (INR)'), { target: { value: eventDraft.ticketPrice } });
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  expect((await form.findByRole('alert')).textContent).toBe('That event code is already in use.');
  expect(form.getByLabelText<HTMLInputElement>('Event name').value).toBe(eventDraft.name);
  expect(form.getByLabelText<HTMLInputElement>('Ticket price (INR)').value).toBe(eventDraft.ticketPrice);
  expect(catalog).toHaveBeenCalledTimes(2);
  expect(screen.getByLabelText('Current route').textContent).toBe('/events/new');
});

it('T014 hides create and edit controls from customers', async () => {
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  expect(screen.queryByRole('link', { name: 'Add event' })).toBeNull();
  expect(screen.queryByRole('button', { name: `Edit ${event.name}` })).toBeNull();
});

it('T018 returns to the filtered catalog on cancel without saving', async () => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockImplementation(async () => Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  await screen.findByRole('table', { name: 'Upcoming events' });
  submitSearch('Music');
  fireEvent.click(await within(screen.getByRole('navigation', { name: 'Main navigation' })).findByRole('link', { name: 'Add event' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Cancel' }));

  await screen.findByRole('heading', { name: event.name });
  expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events/search?name=Music`, expect.anything());
  expect(write).not.toHaveBeenCalled();
});

it('T018 T020 sends signed-out direct visits to sign-in', async () => {
  const { fetchApi, profile, write } = sessionFetch();
  openApp('/events/new', fetchApi);
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(profile).not.toHaveBeenCalled();
  expect(write).not.toHaveBeenCalled();
});

it.each(['admin', 'customer', 'profile error'])('T018 T020 gates direct and refreshed creation visits for %s', async (role) => {
  const { fetchApi, profile, catalog, write } = sessionFetch();
  const app = openApp('/login', fetchApi);
  await signIn();
  app.unmount();
  catalog.mockImplementation(async () => Response.json({ events: [] }));
  profile.mockImplementation(async () => role === 'profile error'
    ? new Response(null, { status: 503 })
    : Response.json({ user: { ...user, role } }));
  const direct = openApp('/events/new', fetchApi);

  if (role === 'admin') {
    expect(await screen.findByRole('form', { name: 'Create event' })).toBeTruthy();
    direct.unmount();
    openApp('/events/new', fetchApi);
    expect(await screen.findByRole('form', { name: 'Create event' })).toBeTruthy();
  } else {
    if (role === 'customer') {
      expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeTruthy();
      expect(screen.getByRole('alert').textContent).toBe('Admin access is required.');
      fireEvent.click(screen.getByRole('link', { name: 'Back to events' }));
      expect(await screen.findByRole('heading', { name: 'Upcoming events' })).toBeTruthy();
    } else expect((await screen.findByRole('alert')).textContent).toBe('Unable to verify event permissions.');
    expect(screen.queryByRole('form', { name: 'Create event' })).toBeNull();
  }
  expect(write).not.toHaveBeenCalled();
});

it.each([
  ['Create event', 'Save event'],
  ['Edit event', 'Save event'],
  ['Delete event', 'Delete event'],
  ['Add seats', 'Add seats'],
])('T020 shows access denial after a forbidden %s write and keeps the session', async (formName, submitName) => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockImplementation(async () => Response.json({ events: [event] }));
  write.mockResolvedValueOnce(Response.json({
    error: { code: 'FORBIDDEN', message: 'Admin access is required.' },
  }, { status: 403 }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  if (formName === 'Create event') {
    await openCreationFromManagement();
  } else {
    const action = formName === 'Add seats' ? 'Add seats to' : formName.split(' ')[0];
    fireEvent.click(await screen.findByRole('button', { name: `${action} ${event.name}` }));
  }
  const form = within(await screen.findByRole('form', { name: formName }));
  if (formName === 'Create event') fillNewEvent(form);
  if (formName === 'Add seats') fireEvent.change(form.getByLabelText('Seats to add'), { target: { value: '12' } });
  fireEvent.click(form.getByRole('button', { name: submitName }));

  expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toBe('Admin access is required.');
  expect(screen.queryByRole('form', { name: formName })).toBeNull();
  fireEvent.click(screen.getByRole('link', { name: 'Back to events' }));
  expect(await screen.findByRole('heading', { name: event.name })).toBeTruthy();
  expect(screen.getByText('Sold out')).toBeTruthy();
  expect(write).toHaveBeenCalledOnce();
});

it('T019 T021 restricts the picker to whole minutes and rejects past and equal starts', async () => {
  const now = new Date(2030, 5, 21, 19, 30);
  vi.spyOn(Date, 'now').mockReturnValue(now.getTime());
  const { fetchApi, write } = eventAdminFetch();
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  openApp('/events/new', fetchApi);
  const form = within(await screen.findByRole('form', { name: 'Create event' }));
  fillNewEvent(form);
  const start = form.getByLabelText<HTMLInputElement>('Start date and time');
  expect(start.step).toBe('60');
  expect(start.min).toBe(localDateTime(new Date(now.getTime() + 60_000)).slice(0, 16));

  for (const value of [localDateTime(new Date(now.getTime() - 60_000)), localDateTime(now)]) {
    fireEvent.change(start, { target: { value } });
    expect(start.validity.rangeUnderflow).toBe(true);
    fireEvent.click(form.getByRole('button', { name: 'Save event' }));
    expect(await form.findByText('Enter a start date and time in the future.')).toBeTruthy();
  }
  fireEvent.change(start, { target: { value: '2030-06-21T19:31:15.123' } });
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  expect(await form.findByText('Enter the start time using hours and minutes.')).toBeTruthy();
  expect(write).not.toHaveBeenCalled();
});

it('T021 advances the picker at the minute boundary and rejects a stale selection', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2030, 5, 21, 19, 29, 59, 500));
  const onSave = vi.fn();
  render(<EventDetailsForm onSave={onSave} onCancel={vi.fn()} />);
  const form = within(screen.getByRole('form', { name: 'Create event' }));
  fillNewEvent(form);
  const start = form.getByLabelText<HTMLInputElement>('Start date and time');
  expect(start.min).toBe('2030-06-21T19:30');
  expect(start.validity.valid).toBe(true);
  await act(async () => { await vi.advanceTimersByTimeAsync(500); });
  expect(start.min).toBe('2030-06-21T19:31');
  expect(start.validity.rangeUnderflow).toBe(true);
  await act(async () => { fireEvent.click(form.getByRole('button', { name: 'Save event' })); });
  expect(form.getByText('Enter a start date and time in the future.')).toBeTruthy();
  expect(onSave).not.toHaveBeenCalled();
});

it('T021 keeps an existing edit timestamp with seconds and milliseconds', async () => {
  vi.stubEnv('TZ', 'Asia/Kolkata');
  const startsAt = '2030-06-20T13:30:47.123Z';
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(<EventDetailsForm event={{ ...event, startsAt }} onSave={onSave} onCancel={vi.fn()} />);
  const form = within(screen.getByRole('form', { name: 'Edit event' }));
  expect(form.getByLabelText<HTMLInputElement>('Start date and time').step).toBe('0.001');
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  await waitFor(() => expect(onSave).toHaveBeenCalledOnce());
  expect(Date.parse(onSave.mock.calls[0][0].startsAt)).toBe(Date.parse(startsAt));
});

it('T019 rejects overlong or blank text and submits trimmed inclusive limits', async () => {
  const { fetchApi, write, catalog } = eventAdminFetch();
  window.sessionStorage.setItem('event-ticket-booking.access-token', 'first-token');
  openApp('/events/new', fetchApi);
  const form = within(await screen.findByRole('form', { name: 'Create event' }));
  fillNewEvent(form);
  const fields = [
    ['Event code', 'E', 50], ['Event name', 'N', 150], ['Venue', 'V', 200], ['Category', 'C', 80],
  ] as const;
  fireEvent.change(form.getByLabelText('Venue'), { target: { value: '   ' } });
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  expect(await form.findByText('Enter a venue.')).toBeTruthy();
  for (const [label, letter, maximum] of fields) {
    fireEvent.change(form.getByLabelText(label), { target: { value: letter.repeat(maximum + 1) } });
  }
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  for (const [, , maximum] of fields) {
    expect(await form.findByText(`Use at most ${maximum} characters.`)).toBeTruthy();
  }
  expect(write).not.toHaveBeenCalled();

  for (const [label, letter, maximum] of fields) {
    fireEvent.change(form.getByLabelText(label), { target: { value: ` ${letter.repeat(maximum)} ` } });
  }
  fireEvent.change(form.getByLabelText('Ticket price (INR)'), { target: { value: '21474836.47' } });
  fireEvent.change(form.getByLabelText('Initial seats'), { target: { value: '2147483647' } });
  write.mockResolvedValueOnce(Response.json({ event }, { status: 201 }));
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  fireEvent.click(form.getByRole('button', { name: 'Save event' }));
  expect(await screen.findByText('Event created.')).toBeTruthy();
  expect(JSON.parse(String(write.mock.calls[0][1]?.body))).toEqual({
    eventCode: 'E'.repeat(50), name: 'N'.repeat(150), venue: 'V'.repeat(200), category: 'C'.repeat(80),
    startsAt: expect.stringMatching(/(?:[+-]\d{2}:\d{2})$/), ticketPrice: '21474836.47', availableSeats: 2_147_483_647,
  });
});

it('T015 confirms delete, accepts an empty 204, and reloads the applied search', async () => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [] }));
  write.mockResolvedValueOnce(new Response(null, { status: 204 }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  await screen.findByRole('heading', { name: event.name });
  submitSearch('Jazz');
  await screen.findByRole('heading', { name: event.name });
  fireEvent.click(await screen.findByRole('button', { name: `Delete ${event.name}` }));
  expect(write).not.toHaveBeenCalled();
  const confirmation = within(screen.getByRole('form', { name: 'Delete event' }));
  expect(confirmation.getByText(/Jazz Night/)).toBeTruthy();
  fireEvent.click(confirmation.getByRole('button', { name: 'Delete event' }));

  expect(await screen.findByText('No events match your filters.')).toBeTruthy();
  expect(screen.getByText(`Deleted ${event.name}.`)).toBeTruthy();
  expect(screen.queryByRole('heading', { name: event.name })).toBeNull();
  expect(write).toHaveBeenCalledExactlyOnceWith(`${apiBase}/api/events/${event.id}`, expect.objectContaining({
    method: 'DELETE', headers: { Authorization: 'Bearer first-token' },
  }));
  expect(write.mock.calls[0][1]?.body).toBeUndefined();
  expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events/search?name=Jazz`, expect.anything());
});

it('T015 validates the seat quantity and reloads the applied search after adding seats', async () => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  const updated = { ...event, availableSeats: 12 };
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [updated] }));
  write.mockResolvedValueOnce(Response.json({ event: updated }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  await screen.findByRole('heading', { name: event.name });
  submitSearch('Jazz');
  await screen.findByRole('heading', { name: event.name });
  fireEvent.click(await screen.findByRole('button', { name: `Add seats to ${event.name}` }));

  const form = within(screen.getByRole('form', { name: 'Add seats' }));
  for (const value of ['0', '1.5']) {
    fireEvent.change(form.getByLabelText('Seats to add'), { target: { value } });
    fireEvent.click(form.getByRole('button', { name: 'Add seats' }));
    expect(await form.findByText('Enter a positive whole seat count.')).toBeTruthy();
    expect(write).not.toHaveBeenCalled();
  }
  fireEvent.change(form.getByLabelText('Seats to add'), { target: { value: '12' } });
  fireEvent.click(form.getByRole('button', { name: 'Add seats' }));
  expect(await screen.findByText('12 available')).toBeTruthy();
  expect(write).toHaveBeenCalledExactlyOnceWith(`${apiBase}/api/events/${event.id}/add-seats`, expect.objectContaining({
    method: 'POST', headers: { Authorization: 'Bearer first-token', 'Content-Type': 'application/json' },
  }));
  expect(JSON.parse(String(write.mock.calls[0][1]?.body))).toEqual({ seats: 12 });
  expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events/search?name=Jazz`, expect.anything());
});

it.each([
  { formName: 'Delete event', actionName: `Delete ${event.name}` },
  { formName: 'Add seats', actionName: `Add seats to ${event.name}` },
])('T015 preserves the saved event and reports a failed $formName request', async ({ formName, actionName }) => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  write.mockResolvedValueOnce(Response.json({
    error: { code: 'VALIDATION_ERROR', message: 'Unable to complete this change.' },
  }, { status: 400 }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  fireEvent.click(await screen.findByRole('button', { name: actionName }));
  const form = within(screen.getByRole('form', { name: formName }));
  if (formName === 'Add seats') fireEvent.change(form.getByLabelText('Seats to add'), { target: { value: '12' } });
  fireEvent.click(form.getByRole('button', { name: formName }));

  expect((await form.findByRole('alert')).textContent).toBe('Unable to complete this change.');
  expect(screen.getByRole('heading', { name: event.name })).toBeTruthy();
  expect(screen.getByText('Sold out')).toBeTruthy();
  expect(catalog).toHaveBeenCalledOnce();
  if (formName === 'Add seats') expect(form.getByLabelText<HTMLInputElement>('Seats to add').value).toBe('12');
});

it('T015 reports a failed refresh while keeping the completed delete outcome', async () => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(new Response(null, { status: 500 }));
  write.mockResolvedValueOnce(new Response(null, { status: 204 }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  fireEvent.click(await screen.findByRole('button', { name: `Delete ${event.name}` }));
  const form = within(screen.getByRole('form', { name: 'Delete event' }));
  fireEvent.click(form.getByRole('button', { name: 'Delete event' }));

  expect((await screen.findByRole('alert')).textContent).toBe('Unable to load events.');
  expect(screen.getByText(`Deleted ${event.name}.`)).toBeTruthy();
  expect(screen.queryByRole('form', { name: 'Delete event' })).toBeNull();
  expect(write).toHaveBeenCalledOnce();
});

it('T015 hides delete and add-seats controls from customers', async () => {
  const { fetchApi, catalog } = sessionFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openCatalog();
  await screen.findByRole('heading', { name: event.name });
  expect(screen.queryByRole('button', { name: `Delete ${event.name}` })).toBeNull();
  expect(screen.queryByRole('button', { name: `Add seats to ${event.name}` })).toBeNull();
});

it('Evently redesign T010 keeps the filtered table beside the creation form and returns to the same filters', async () => {
  const { fetchApi, catalog } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  await screen.findByRole('heading', { name: event.name });
  submitSearch('Jazz');
  await screen.findByRole('heading', { name: event.name });
  await openCreationFromManagement();

  const workspace = within(await screen.findByRole('region', { name: 'Event workspace' }));
  expect(await workspace.findByRole('table', { name: 'Upcoming events' })).toBeTruthy();
  expect(workspace.getByRole('form', { name: 'Create event' })).toBeTruthy();
  expect(screen.getByRole('heading', { name: 'Add event', level: 1 })).toBeTruthy();
  expect(catalog).toHaveBeenLastCalledWith(`${apiBase}/api/events/search?name=Jazz`, expect.anything());
  expect(screen.getByRole('region', { name: 'Event workspace' }).getAttribute('data-form-open')).toBe('true');

  fireEvent.click(workspace.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByLabelText('Current route').textContent).toBe('/events/manage');
  expect((await screen.findByLabelText<HTMLInputElement>('Event name')).value).toBe('Jazz');
});

it('Evently redesign T010 shows the edit form in the workspace with the table and returns focus context on cancel', async () => {
  const { fetchApi, catalog } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  fireEvent.click(await screen.findByRole('button', { name: `Edit ${event.name}` }));
  const workspace = within(screen.getByRole('region', { name: 'Event workspace' }));
  expect(workspace.getByRole('table', { name: 'Upcoming events' })).toBeTruthy();
  expect(workspace.getByRole('form', { name: 'Edit event' })).toBeTruthy();
  fireEvent.click(workspace.getByRole('button', { name: 'Cancel' }));
  expect(screen.getByRole('region', { name: 'Event workspace' }).getAttribute('data-form-open')).toBe('false');
  expect(screen.queryByRole('form', { name: 'Edit event' })).toBeNull();
});

it('Evently redesign T011 shows current seats beside the addition control', async () => {
  const stocked = { ...event, availableSeats: 5 };
  const { fetchApi, catalog } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [stocked] }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  fireEvent.click(await screen.findByRole('button', { name: `Add seats to ${stocked.name}` }));
  const form = within(screen.getByRole('form', { name: 'Add seats' }));
  expect(form.getByText(stocked.name)).toBeTruthy();
  expect(form.getByText('Current seats: 5')).toBeTruthy();
  expect(screen.getByRole('region', { name: 'Event workspace' }).contains(form.getByLabelText('Seats to add'))).toBe(true);
});

it.each(['filtered out', 'read failure'])('Evently redesign T011 keeps the named seat result after %s', async (outcome) => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }))
    .mockResolvedValueOnce(outcome === 'filtered out'
      ? Response.json({ events: [] }) : new Response(null, { status: 500 }));
  write.mockResolvedValueOnce(Response.json({ event: { ...event, availableSeats: 12 } }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  fireEvent.click(await screen.findByRole('button', { name: `Add seats to ${event.name}` }));
  const form = within(screen.getByRole('form', { name: 'Add seats' }));
  fireEvent.change(form.getByLabelText('Seats to add'), { target: { value: '12' } });
  fireEvent.click(form.getByRole('button', { name: 'Add seats' }));

  expect(await screen.findByText(`Seats added to ${event.name}. 12 seats now available.`)).toBeTruthy();
  await waitFor(() => expect(catalog).toHaveBeenCalledTimes(2));
  expect(screen.getByText(`Seats added to ${event.name}. 12 seats now available.`)).toBeTruthy();
});

it('Evently redesign T012 review keeps the original event identity visible while editing', async () => {
  const { fetchApi, catalog } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  fireEvent.click(await screen.findByRole('button', { name: `Edit ${event.name}` }));
  const form = within(screen.getByRole('form', { name: 'Edit event' }));
  expect(form.getByText(`Editing ${event.eventCode} · ${event.name}`)).toBeTruthy();
  fireEvent.change(form.getByLabelText('Event name'), { target: { value: 'Renamed' } });
  expect(form.getByText(`Editing ${event.eventCode} · ${event.name}`)).toBeTruthy();
});

it('Evently redesign T012 review disables row actions while an event write is pending', async () => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  let finish!: (response: Response) => void;
  catalog.mockResolvedValueOnce(Response.json({ events: [event] })).mockResolvedValue(Response.json({ events: [event] }));
  write.mockReturnValueOnce(new Promise<Response>((resolve) => { finish = resolve; }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  fireEvent.click(await screen.findByRole('button', { name: `Add seats to ${event.name}` }));
  const form = within(screen.getByRole('form', { name: 'Add seats' }));
  fireEvent.change(form.getByLabelText('Seats to add'), { target: { value: '3' } });
  fireEvent.click(form.getByRole('button', { name: 'Add seats' }));
  await waitFor(() => expect(write).toHaveBeenCalledOnce());
  for (const name of [`Edit ${event.name}`, `Add seats to ${event.name}`, `Delete ${event.name}`]) {
    expect(screen.getByRole<HTMLButtonElement>('button', { name }).disabled).toBe(true);
  }
  await act(async () => { finish(Response.json({ event: { ...event, availableSeats: 3 } })); });
  await waitFor(() => expect(screen.getByRole<HTMLButtonElement>('button', { name: `Delete ${event.name}` }).disabled).toBe(false));
});

it('Evently redesign T012 review restores focus after closing an admin form', async () => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValue(Response.json({ events: [event] }));
  write.mockResolvedValueOnce(new Response(null, { status: 204 }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  const edit = await screen.findByRole('button', { name: `Edit ${event.name}` });
  fireEvent.click(edit);
  fireEvent.click(within(screen.getByRole('form', { name: 'Edit event' })).getByRole('button', { name: 'Cancel' }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: `Edit ${event.name}` }));

  catalog.mockResolvedValue(Response.json({ events: [] }));
  fireEvent.click(screen.getByRole('button', { name: `Delete ${event.name}` }));
  fireEvent.click(within(screen.getByRole('form', { name: 'Delete event' })).getByRole('button', { name: 'Delete event' }));
  await screen.findByText(`Deleted ${event.name}.`);
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Manage events', level: 1 })));
});

it('Evently redesign T012 review announces seat validation and shows the API delete protection message', async () => {
  const { fetchApi, catalog, write } = eventAdminFetch();
  catalog.mockResolvedValueOnce(Response.json({ events: [event] }));
  const message = 'This event has bookings and cannot be deleted.';
  write.mockResolvedValueOnce(Response.json({ error: { code: 'EVENT_HAS_BOOKINGS', message } }, { status: 409 }));
  openApp('/login', fetchApi);
  await signIn();
  openManagement();
  fireEvent.click(await screen.findByRole('button', { name: `Add seats to ${event.name}` }));
  const seats = within(screen.getByRole('form', { name: 'Add seats' }));
  fireEvent.change(seats.getByLabelText('Seats to add'), { target: { value: 'abc' } });
  fireEvent.click(seats.getByRole('button', { name: 'Add seats' }));
  expect((await seats.findByRole('alert')).textContent).toBe('Enter a positive whole seat count.');

  fireEvent.click(screen.getByRole('button', { name: `Delete ${event.name}` }));
  const form = within(screen.getByRole('form', { name: 'Delete event' }));
  fireEvent.click(form.getByRole('button', { name: 'Delete event' }));
  expect((await form.findByRole('alert')).textContent).toBe(message);
  expect(screen.getByRole('heading', { name: event.name })).toBeTruthy();
});
