import { cleanup, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from '../src/App';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function openLanding(path = '/', health: Promise<Response> | Response = Response.json({ status: 'ok' }), baseUrl = 'http://api.example.test:4100') {
  vi.stubEnv('VITE_API_BASE_URL', baseUrl);
  const fetchHealth = vi.fn().mockReturnValue(Promise.resolve(health));
  vi.stubGlobal('fetch', fetchHealth);
  render(<MemoryRouter initialEntries={[path]}><App /></MemoryRouter>);
  return fetchHealth;
}

it('Landing T002 introduces Evently with one heading, a tagline and both account actions', async () => {
  openLanding();

  expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  expect(screen.getByRole('heading', { level: 1, name: 'Event Ticket Booking' })).toBeTruthy();
  expect(screen.getByText('Find events, book your seats and manage every reservation in one place.')).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Create an account' }).getAttribute('href')).toBe('/register');
  expect(screen.getByRole('link', { name: 'Sign in' }).getAttribute('href')).toBe('/login');
  expect(screen.getByRole('link', { name: 'Evently' }).getAttribute('href')).toBe('/');
  await screen.findByText('API connected');
});

it('Landing T002 explains browsing, booking and event management in three labelled blocks', async () => {
  openLanding();

  const headings = screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent);
  expect(headings).toEqual(['Find the right event', 'Book with live availability', 'Run events as an admin']);
  const blocks = screen.getAllByRole('region');
  expect(blocks).toHaveLength(3);
  expect(within(blocks[0]).getByText(/filter by name, venue, category, dates and price/i)).toBeTruthy();
  expect(within(blocks[1]).getByText(/see the exact total, and cancel before the event starts/i)).toBeTruthy();
  expect(within(blocks[2]).getByText(/add seats/i)).toBeTruthy();
  await screen.findByText('API connected');
});

it('Landing T002 provides header, main and footer landmarks', async () => {
  openLanding();

  expect(screen.getByRole('banner')).toBeTruthy();
  expect(screen.getByRole('main')).toBeTruthy();
  expect(screen.getByRole('contentinfo').textContent).toContain('Evently');
  await screen.findByText('API connected');
});

it('Landing T002 announces a connected API politely and a failed one as an alert', async () => {
  openLanding();
  expect((await screen.findByRole('status')).textContent).toBe('API connected');
  cleanup();

  openLanding('/', Response.json({ status: 'ok' }, { status: 500 }));
  expect((await screen.findByRole('alert')).textContent).toBe('Unable to connect to the API');
  expect(screen.queryByRole('status')).toBeNull();
});

it('Landing T002 shows no connection status and makes no request without an API address', () => {
  const fetchHealth = openLanding('/', Response.json({ status: 'ok' }), '');

  expect(fetchHealth).not.toHaveBeenCalled();
  expect(screen.queryByRole('status')).toBeNull();
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByRole('link', { name: 'Create an account' })).toBeTruthy();
});

it('Landing T002 renders the landing page on the root path and on unknown paths', async () => {
  openLanding('/');
  expect(screen.getByRole('heading', { level: 1, name: 'Event Ticket Booking' })).toBeTruthy();
  await screen.findByText('API connected');
  cleanup();

  openLanding('/no-such-page');
  expect(screen.getByRole('heading', { level: 1, name: 'Event Ticket Booking' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Sign in' })).toBeTruthy();
  await screen.findByText('API connected');
});

it('Landing T003 keeps a polite live region and reserved space around the connection status', async () => {
  openLanding();

  const status = await screen.findByRole('status');
  const area = status.parentElement as HTMLElement;
  // The wrapper exists from the first render, so assistive technology hears the status when it is added to it.
  expect(area.getAttribute('aria-live')).toBe('polite');
  // Reserved height keeps the page from shifting when the status appears.
  expect(area.className).toContain('min-h-8');
});

it('Landing T003 gives the header wordmark a link at least 40 pixels tall', async () => {
  openLanding();

  const wordmark = screen.getByRole('link', { name: 'Evently' });
  expect(wordmark.className).toContain('py-2');
  await screen.findByText('API connected');
});
