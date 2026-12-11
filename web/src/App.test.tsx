import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('WEB-01 shows the Event Ticket Booking app heading', () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.example.test:4100');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({})));
  render(<App />, { wrapper: MemoryRouter });

  expect(screen.getByRole('heading', { level: 1, name: 'Event Ticket Booking' })).toBeTruthy();
});

it('WEB-02 requests the configured health endpoint and shows API connected', async () => {
  const baseUrl = 'http://api.example.test:4100';
  const fetchHealth = vi.fn().mockResolvedValue(Response.json({ status: 'ok' }, { status: 200 }));
  vi.stubEnv('VITE_API_BASE_URL', baseUrl);
  vi.stubGlobal('fetch', fetchHealth);

  render(<App />, { wrapper: MemoryRouter });

  expect(fetchHealth).toHaveBeenCalledWith(`${baseUrl}/api/health`, { method: 'GET' });
  expect(await screen.findByText('API connected')).toBeTruthy();
});

it('WEB-03 shows the error message when the health request rejects', async () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.example.test:4100');
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

  render(<App />, { wrapper: MemoryRouter });

  expect(await screen.findByText('Unable to connect to the API')).toBeTruthy();
});

it('WEB-04 shows the error message when the health request resolves with HTTP 500', async () => {
  const response = Response.json({ status: 'ok' }, { status: 500 });
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.example.test:4100');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

  render(<App />, { wrapper: MemoryRouter });

  expect(await screen.findByText('Unable to connect to the API')).toBeTruthy();
});
