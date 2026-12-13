import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../src/App';

const apiBase = 'http://api.example.test:4100';
const sessionKey = 'event-ticket-booking.access-token';
const user = { id: 'account', name: 'Booking Customer', email: 'customer@example.test', role: 'customer' };
const booking = {
  id: 'booking', userId: user.id, eventId: 'event', eventName: 'Jazz Night', venue: 'Concert Hall',
  startsAt: '2030-06-20T13:30:00.000Z', tickets: 2, unitPrice: '500.00', totalPrice: '1000.00',
  bookedAt: '2026-12-10T12:00:00.000Z', status: 'confirmed',
};

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function historyFetch() {
  const history = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  const cancel = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>();
  const fetchApi = (url: RequestInfo | URL, init?: RequestInit) => {
    const address = String(url);
    switch (new URL(address).pathname) {
      case '/api/auth/login': return Promise.resolve(Response.json({ token: 'new-token', user }));
      case '/api/auth/me': return Promise.resolve(Response.json({ user }));
      case '/api/events': return Promise.resolve(Response.json({ events: [] }));
      case '/api/bookings/me':
        if (screen.queryByRole('heading', { name: 'Dashboard', level: 1 })) {
          return Promise.resolve(Response.json({ bookings: [] }));
        }
        return history(address, init);
      default: return init?.method === 'POST' ? cancel(address, init) : history(address, init);
    }
  };
  return { fetchApi, history, cancel };
}

function openApp(path: string, fetchApi: typeof fetch) {
  vi.stubEnv('VITE_API_BASE_URL', `${apiBase}/`);
  vi.stubGlobal('fetch', fetchApi);
  render(<MemoryRouter initialEntries={[path]}>
    <App /><Link to="/dashboard">Visit dashboard</Link><Link to="/bookings">Visit bookings</Link>
  </MemoryRouter>);
}

function deferResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((complete) => { resolve = complete; });
  return { promise, resolve };
}

it('Evently redesign T004 retries history and retains the returned order and stored totals', async () => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history } = historyFetch();
  const past = {
    ...booking, id: 'older-booking', eventName: 'Past theatre performance', status: 'cancelled',
    startsAt: '2026-12-05T13:00:00.000Z', bookedAt: '2026-11-30T12:00:00.000Z', totalPrice: '1750.50',
  };
  history.mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ bookings: [booking, past] }));
  openApp('/bookings', fetchApi);

  expect((await screen.findByRole('alert')).textContent).toBe('Unable to load bookings.');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

  expect(await screen.findByRole('heading', { name: past.eventName })).toBeTruthy();
  const rows = screen.getAllByRole('listitem');
  expect(rows.map((row) => within(row).getByRole('heading').textContent)).toEqual([booking.eventName, past.eventName]);
  expect(within(rows[0]).getByText('Confirmed')).toBeTruthy();
  expect(within(rows[1]).getByText('Cancelled')).toBeTruthy();
  const currency = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' });
  expect(within(rows[1]).getByText(currency.format(1750.50))).toBeTruthy();
  expect(within(rows[1]).queryByRole('button', { name: /Cancel/ })).toBeNull();
  expect(history).toHaveBeenCalledTimes(2);
  expect(history).toHaveBeenLastCalledWith(`${apiBase}/api/bookings/me`, expect.objectContaining({
    method: 'GET', headers: { Authorization: 'Bearer current-token' },
  }));
});

it('Evently redesign T004 offers discovery from the empty history state', async () => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history } = historyFetch();
  history.mockResolvedValueOnce(Response.json({ bookings: [] }));
  openApp('/bookings', fetchApi);

  const empty = await screen.findByText('You have no bookings yet.');
  const browse = within(empty.parentElement!).getByRole('link', { name: 'Browse events' });
  expect(browse.getAttribute('href')).toBe('/events');
});

it('Story 5 T013 displays the signed-in customer’s booking details and stored total', async () => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history } = historyFetch();
  history.mockResolvedValueOnce(Response.json({ bookings: [booking] }));
  openApp('/bookings', fetchApi);

  const row = within(await screen.findByRole('listitem'));
  expect(row.getByRole('heading', { name: booking.eventName })).toBeTruthy();
  expect(row.getByText(booking.venue)).toBeTruthy();
  expect(row.getByText('2')).toBeTruthy();
  expect(row.getByText('Confirmed')).toBeTruthy();
  const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });
  expect(row.getByText(dates.format(new Date(booking.startsAt)))).toBeTruthy();
  expect(row.getByText(dates.format(new Date(booking.bookedAt)))).toBeTruthy();
  const amount = new Intl.NumberFormat(undefined, { style: 'currency', currency: 'INR' }).format(1000);
  expect(row.getByText(amount)).toBeTruthy();
  expect(history).toHaveBeenCalledExactlyOnceWith(`${apiBase}/api/bookings/me`, expect.objectContaining({
    method: 'GET', headers: { Authorization: 'Bearer current-token' },
  }));
});

it('Story 5 T013 opens My Bookings from the signed-in dashboard', async () => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history } = historyFetch();
  history.mockResolvedValueOnce(Response.json({ bookings: [] }));
  openApp('/dashboard', fetchApi);
  const link = screen.getByRole('link', { name: 'My Bookings' });
  expect(link.getAttribute('href')).toBe('/bookings');
  fireEvent.click(link);
  expect(await screen.findByRole('heading', { name: 'My Bookings' })).toBeTruthy();
  expect(await screen.findByText('You have no bookings yet.')).toBeTruthy();
});

it('Story 5 T013 redirects signed-out direct visits without loading history', async () => {
  const { fetchApi, history } = historyFetch();
  openApp('/bookings', fetchApi);
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(history).not.toHaveBeenCalled();
});

it.each([
  ['empty', () => Response.json({ bookings: [] }), 'You have no bookings yet.', 'status'],
  ['error', () => new Response(null, { status: 503 }), 'Unable to load bookings.', 'alert'],
] as const)('Story 5 T013 renders loading and the %s history state', async (_state, respond, message, role) => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history } = historyFetch();
  const pending = deferResponse();
  history.mockReturnValueOnce(pending.promise);
  openApp('/bookings', fetchApi);
  expect(screen.getByText('Loading bookings…').getAttribute('role')).toBe('status');
  await act(async () => { pending.resolve(respond()); await pending.promise; });
  expect(screen.getByText(message).getAttribute('role')).toBe(role);
  expect(screen.queryByText('Loading bookings…')).toBeNull();
});

it.each(['current', 'superseded'] as const)('Story 5 T013 handles a 401 for the %s history session', async (session) => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history } = historyFetch();
  const pending = deferResponse();
  history.mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(Response.json({ bookings: [booking] }));
  openApp('/bookings', fetchApi);
  if (session === 'superseded') {
    fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Synthetic booking password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    fireEvent.click(await screen.findByRole('link', { name: 'My Bookings' }));
    expect(await screen.findByRole('heading', { name: booking.eventName })).toBeTruthy();
  }
  await act(async () => { pending.resolve(new Response(null, { status: 401 })); await pending.promise; });
  if (session === 'current') {
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(window.sessionStorage.getItem(sessionKey)).toBeNull();
  } else {
    expect(screen.getByRole('heading', { name: booking.eventName })).toBeTruthy();
    expect(history.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(window.sessionStorage.getItem(sessionKey)).toBe('new-token');
  }
});

it('Story 5 T017 cancels an eligible booking and retains its visible history row', async () => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history, cancel } = historyFetch();
  history.mockResolvedValueOnce(Response.json({ bookings: [booking] }));
  cancel.mockResolvedValueOnce(Response.json({
    booking: { id: booking.id, eventId: booking.eventId, status: 'cancelled' }, availableSeats: 5,
  }));
  openApp('/bookings', fetchApi);
  const row = within(await screen.findByRole('listitem'));
  fireEvent.click(row.getByRole('button', { name: `Cancel ${booking.eventName}` }));
  fireEvent.click(row.getByRole('button', { name: 'Confirm cancellation' }));
  expect(await row.findByText('Cancelled')).toBeTruthy();
  expect(row.getByRole('heading', { name: booking.eventName })).toBeTruthy();
  expect(row.getByText(booking.venue)).toBeTruthy();
  expect(row.queryByRole('button', { name: `Cancel ${booking.eventName}` })).toBeNull();
  expect(cancel).toHaveBeenCalledExactlyOnceWith(`${apiBase}/api/bookings/${booking.id}/cancel`, {
    method: 'POST', headers: { Authorization: 'Bearer current-token' },
  });
});

it('Story 5 T017 only offers cancellation on upcoming confirmed bookings as time advances', async () => {
  vi.useFakeTimers();
  const start = Date.parse(booking.startsAt);
  vi.setSystemTime(start - 100);
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history } = historyFetch();
  history.mockResolvedValueOnce(Response.json({ bookings: [
    booking,
    { ...booking, id: 'same', eventName: 'Starting now', startsAt: new Date(start - 100).toISOString() },
    { ...booking, id: 'past', eventName: 'Past concert', startsAt: new Date(start - 101).toISOString() },
    { ...booking, id: 'cancelled', eventName: 'Cancelled concert', status: 'cancelled' },
  ] }));
  await act(async () => { openApp('/bookings', fetchApi); });
  const cancelButtons = () => screen.queryAllByRole('button', { name: /^Cancel / });
  expect(cancelButtons().map((button) => button.getAttribute('aria-label'))).toEqual([`Cancel ${booking.eventName}`]);
  await act(async () => { vi.advanceTimersByTime(100); });
  expect(cancelButtons()).toHaveLength(0);
});

it('Story 5 T017 shows the rejection and retains the last server-confirmed row until refreshed', async () => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history, cancel } = historyFetch();
  history.mockResolvedValueOnce(Response.json({ bookings: [booking] }))
    .mockResolvedValueOnce(Response.json({ bookings: [{ ...booking, status: 'cancelled' }] }));
  const message = 'This booking is already cancelled.';
  cancel.mockResolvedValueOnce(Response.json({ error: { code: 'BOOKING_ALREADY_CANCELLED', message } }, { status: 409 }));
  openApp('/bookings', fetchApi);
  const row = within(await screen.findByRole('listitem'));
  fireEvent.click(row.getByRole('button', { name: `Cancel ${booking.eventName}` }));
  fireEvent.click(row.getByRole('button', { name: 'Confirm cancellation' }));
  expect((await row.findByRole('alert')).textContent).toBe(message);
  expect(row.getByText('Confirmed')).toBeTruthy();
  expect(row.queryByText('Cancelled')).toBeNull();
  expect(history).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));
  fireEvent.click(await screen.findByRole('link', { name: 'My Bookings' }));
  expect(await screen.findByText('Cancelled')).toBeTruthy();
  expect(screen.queryByRole('alert')).toBeNull();
});

it.each(['current', 'superseded'] as const)('Story 5 T017 handles a cancellation 401 for the %s session', async (session) => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history, cancel } = historyFetch();
  const pending = deferResponse();
  history.mockImplementation(() => Promise.resolve(Response.json({ bookings: [booking] })));
  cancel.mockReturnValueOnce(pending.promise);
  openApp('/bookings', fetchApi);
  fireEvent.click(await screen.findByRole('button', { name: `Cancel ${booking.eventName}` }));
  fireEvent.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
  if (session === 'superseded') {
    fireEvent.click(screen.getByRole('link', { name: 'Dashboard' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: user.email } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'Synthetic booking password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    fireEvent.click(await screen.findByRole('link', { name: 'My Bookings' }));
    expect(await screen.findByText('Confirmed')).toBeTruthy();
  }
  await act(async () => { pending.resolve(new Response(null, { status: 401 })); await pending.promise; });
  if (session === 'current') {
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
    expect(window.sessionStorage.getItem(sessionKey)).toBeNull();
  } else {
    expect(screen.getByText('Confirmed')).toBeTruthy();
    expect(window.sessionStorage.getItem(sessionKey)).toBe('new-token');
    expect(screen.queryByRole('alert')).toBeNull();
  }
});

it('Evently redesign T009 names the booking, dismisses without a request and restores focus', async () => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history, cancel } = historyFetch();
  history.mockResolvedValueOnce(Response.json({ bookings: [booking] }));
  openApp('/bookings', fetchApi);
  const row = within(await screen.findByRole('listitem'));
  const trigger = row.getByRole('button', { name: `Cancel ${booking.eventName}` });
  fireEvent.click(trigger);
  const confirmation = within(row.getByRole('group', { name: 'Confirm cancellation' }));
  expect(confirmation.getByText(/Jazz Night/)).toBeTruthy();
  expect(confirmation.getByText(/2 tickets/)).toBeTruthy();
  expect(cancel).not.toHaveBeenCalled();

  fireEvent.click(confirmation.getByRole('button', { name: 'Keep booking' }));
  expect(row.queryByRole('group', { name: 'Confirm cancellation' })).toBeNull();
  expect(document.activeElement).toBe(row.getByRole('button', { name: `Cancel ${booking.eventName}` }));

  fireEvent.click(row.getByRole('button', { name: `Cancel ${booking.eventName}` }));
  fireEvent.keyDown(row.getByRole('group', { name: 'Confirm cancellation' }), { key: 'Escape' });
  expect(row.queryByRole('group', { name: 'Confirm cancellation' })).toBeNull();
  expect(document.activeElement).toBe(row.getByRole('button', { name: `Cancel ${booking.eventName}` }));
  expect(cancel).not.toHaveBeenCalled();
});

it('Evently redesign T009 sends one bodyless POST after confirmation and blocks repeats', async () => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history, cancel } = historyFetch();
  const pending = deferResponse();
  history.mockResolvedValueOnce(Response.json({ bookings: [booking] }));
  cancel.mockReturnValueOnce(pending.promise);
  openApp('/bookings', fetchApi);
  const row = within(await screen.findByRole('listitem'));
  fireEvent.click(row.getByRole('button', { name: `Cancel ${booking.eventName}` }));
  const confirm = row.getByRole('button', { name: 'Confirm cancellation' });
  fireEvent.click(confirm);
  fireEvent.click(confirm);
  expect(cancel).toHaveBeenCalledExactlyOnceWith(`${apiBase}/api/bookings/${booking.id}/cancel`, {
    method: 'POST', headers: { Authorization: 'Bearer current-token' },
  });
  await act(async () => {
    pending.resolve(Response.json({ booking: { id: booking.id, eventId: booking.eventId, status: 'cancelled' } }));
    await pending.promise;
  });
  expect(await row.findByText('Cancelled')).toBeTruthy();
  expect(row.queryByRole('group', { name: 'Confirm cancellation' })).toBeNull();
});

it('Evently redesign T009 sends no request when the event starts while confirmation is open', async () => {
  vi.useFakeTimers();
  const start = Date.parse(booking.startsAt);
  vi.setSystemTime(start - 100);
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history, cancel } = historyFetch();
  history.mockResolvedValueOnce(Response.json({ bookings: [booking] }));
  await act(async () => { openApp('/bookings', fetchApi); });
  fireEvent.click(screen.getByRole('button', { name: `Cancel ${booking.eventName}` }));
  expect(screen.getByRole('button', { name: 'Confirm cancellation' })).toBeTruthy();
  await act(async () => { vi.advanceTimersByTime(100); });
  expect(screen.queryByRole('button', { name: 'Confirm cancellation' })).toBeNull();
  expect(screen.queryByRole('group', { name: 'Confirm cancellation' })).toBeNull();
  expect(cancel).not.toHaveBeenCalled();
});

it('Evently redesign T012 review keeps focus on the booking after a rejected or successful cancellation', async () => {
  window.sessionStorage.setItem(sessionKey, 'current-token');
  const { fetchApi, history, cancel } = historyFetch();
  history.mockResolvedValueOnce(Response.json({ bookings: [booking] }));
  cancel.mockResolvedValueOnce(Response.json({ error: { code: 'X', message: 'Nope.' } }, { status: 409 }))
    .mockResolvedValueOnce(Response.json({ booking: { id: booking.id, eventId: booking.eventId, status: 'cancelled' } }));
  openApp('/bookings', fetchApi);
  const row = within(await screen.findByRole('listitem'));
  fireEvent.click(row.getByRole('button', { name: `Cancel ${booking.eventName}` }));
  fireEvent.click(row.getByRole('button', { name: 'Confirm cancellation' }));
  await row.findByText('Nope.');
  expect(document.activeElement).toBe(row.getByRole('button', { name: `Cancel ${booking.eventName}` }));

  fireEvent.click(row.getByRole('button', { name: `Cancel ${booking.eventName}` }));
  fireEvent.click(row.getByRole('button', { name: 'Confirm cancellation' }));
  await row.findByText('Cancelled');
  expect(document.activeElement).toBe(row.getByText('Cancelled'));
});
