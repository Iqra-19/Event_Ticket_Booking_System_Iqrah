import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import App from './App';

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function CurrentPath() {
  return <output aria-label="Current path">{useLocation().pathname}</output>;
}

it('T006 submits customer registration and opens sign-in after HTTP 201', async () => {
  const baseUrl = 'http://api.example.test:4100';
  const details = {
    name: 'Test Customer',
    email: 'customer@example.test',
    password: 'Synthetic registration password',
  };
  const fetchApi = vi.fn().mockResolvedValue(Response.json({
    user: { id: 'test-id', name: details.name, email: details.email, role: 'customer' },
  }, { status: 201 }));
  vi.stubEnv('VITE_API_BASE_URL', `${baseUrl}/`);
  vi.stubGlobal('fetch', fetchApi);

  render(
    <MemoryRouter initialEntries={['/register']}>
      <App />
      <CurrentPath />
    </MemoryRouter>,
  );

  expect(screen.getByRole('heading', { name: 'Create an account' })).toBeTruthy();
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: details.name } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: details.email } });
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: details.password } });
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(screen.getByLabelText('Current path').textContent).toBe('/login');
  expect(fetchApi).toHaveBeenCalledWith(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(details),
  });
});

it('T006 opens registration from the home link', () => {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.example.test:4100');
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(Response.json({})));

  render(
    <MemoryRouter>
      <App />
      <CurrentPath />
    </MemoryRouter>,
  );

  fireEvent.click(screen.getByRole('link', { name: 'Create an account' }));
  expect(screen.getByLabelText('Current path').textContent).toBe('/register');
  expect(screen.getByRole('heading', { name: 'Create an account' })).toBeTruthy();
});
