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
  const fetchApi = (url: RequestInfo | URL, init?: RequestInit) => {
    const address = String(url);
    switch (new URL(address).pathname) {
      case '/api/auth/login': return Promise.resolve(Response.json({ token: 'new-token', user }));
      case '/api/auth/me': return Promise.resolve(Response.json({ user }));
      default: return history(address, init);
    }
  };
  return { fetchApi, history };
}

function openApp(path: string, fetchApi: typeof fetch) {
  vi.stubEnv('VITE_API_BASE_URL', `${apiBase}/`);
  vi.stubGlobal('fetch', fetchApi);
  render(<MemoryRouter initialEntries={[path]}>
    <App /><Link to="/dashboard">Visit dashboard</Link><Link to="/bookings">Visit bookings</Link>
  </MemoryRouter>);
}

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
