import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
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

const validRegistration = {
  Name: 'Test Customer',
  Email: 'customer@example.test',
  Password: 'Synthetic registration password',
};

function openRegistration(fetchApi = vi.fn().mockResolvedValue(new Response(null, { status: 201 }))) {
  vi.stubEnv('VITE_API_BASE_URL', 'http://api.example.test:4100');
  vi.stubGlobal('fetch', fetchApi);
  render(
    <MemoryRouter initialEntries={['/register']}>
      <App />
      <CurrentPath />
    </MemoryRouter>,
  );
  return fetchApi;
}

function submitRegistration(values: typeof validRegistration) {
  for (const [label, value] of Object.entries(values)) {
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  }
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }));
}

it('Evently redesign T002 links registration and sign-in in both directions', () => {
  const fetchApi = openRegistration();

  fireEvent.click(screen.getByRole('link', { name: 'Sign in' }));
  expect(screen.getByRole('heading', { name: 'Sign in' })).toBeTruthy();
  fireEvent.click(screen.getByRole('link', { name: 'Create an account' }));
  expect(screen.getByRole('heading', { name: 'Create an account' })).toBeTruthy();
  expect(fetchApi).not.toHaveBeenCalled();
});

it('Evently redesign T002 sends only one registration while a request is pending', async () => {
  let respond!: (response: Response) => void;
  const request = new Promise<Response>((resolve) => { respond = resolve; });
  const fetchApi = openRegistration(vi.fn().mockReturnValue(request));
  const submit = screen.getByRole<HTMLButtonElement>('button', { name: 'Create account' });
  submitRegistration(validRegistration);
  await waitFor(() => expect(fetchApi).toHaveBeenCalledOnce());

  expect(submit.disabled).toBe(true);
  await act(async () => { fireEvent.submit(submit.form!); });
  expect(fetchApi).toHaveBeenCalledOnce();
  expect(submit.disabled).toBe(true);

  respond(new Response(null, { status: 201 }));
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
});

it('T007 shows required errors for all empty fields and stays on registration', async () => {
  const fetchApi = openRegistration();
  submitRegistration({ Name: ' ', Email: '', Password: '' });

  expect(await screen.findByText('Enter a name.')).toBeTruthy();
  expect(screen.getByText('Enter an email address.')).toBeTruthy();
  expect(screen.getByText('Enter a password.')).toBeTruthy();
  expect(screen.getByLabelText('Current path').textContent).toBe('/register');
  expect(fetchApi).not.toHaveBeenCalled();
});

it.each([
  { field: 'Name', value: 'é'.repeat(101), message: 'Use at most 100 characters.', scenario: 'overlong name' },
  { field: 'Email', value: 'invalid-email', message: 'Enter a valid email address.', scenario: 'malformed email' },
  {
    field: 'Email', value: `${'a'.repeat(64)}@${'b'.repeat(63)}.${'c'.repeat(63)}.${'d'.repeat(63)}.test`,
    message: 'Use at most 254 characters.', scenario: 'overlong email',
  },
  {
    field: 'Password', value: '😀'.repeat(14), message: 'Use at least 15 characters and at most 72 UTF-8 bytes.',
    scenario: '14-code-point password',
  },
  {
    field: 'Password', value: `${'😀'.repeat(18)}a`, message: 'Use at least 15 characters and at most 72 UTF-8 bytes.',
    scenario: '73-byte password',
  },
])('T007 shows a field error for a $scenario and sends no POST', async ({ field, value, message }) => {
  const fetchApi = openRegistration();
  submitRegistration({ ...validRegistration, [field]: value });

  const feedback = await screen.findByText(message);
  expect(screen.getByLabelText(field).getAttribute('aria-describedby')).toBe(feedback.id);
  expect(feedback.id).not.toBe('');
  expect(screen.getByLabelText('Current path').textContent).toBe('/register');
  expect(fetchApi).not.toHaveBeenCalled();
});

it.each([
  { scenario: '15 code points', password: '😀'.repeat(15) },
  { scenario: '72 UTF-8 bytes', password: '😀'.repeat(18) },
])('T007 submits valid registration at the $scenario password boundary', async ({ password }) => {
  const fetchApi = openRegistration();
  submitRegistration({ ...validRegistration, Name: '😀'.repeat(100), Password: password });

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy();
  expect(fetchApi).toHaveBeenCalledOnce();
});

it.each([
  {
    scenario: 'an email conflict',
    mockFetch: () => vi.fn().mockResolvedValue(Response.json({
      error: { code: 'EMAIL_EXISTS', message: 'An account already exists for this email address.' },
    }, { status: 409 })),
    message: 'An account already exists for this email address.',
  },
  {
    scenario: 'an unexpected HTTP error',
    mockFetch: () => vi.fn().mockResolvedValue(new Response('Unavailable', { status: 503 })),
    message: 'Unable to create your account. Try again.',
  },
  {
    scenario: 'a network failure',
    mockFetch: () => vi.fn().mockRejectedValue(new Error('Network request failed.')),
    message: 'Unable to create your account. Try again.',
  },
])('T008 shows a registration error after $scenario', async ({ mockFetch, message }) => {
  const fetchApi = openRegistration(mockFetch());
  submitRegistration(validRegistration);

  expect((await screen.findByRole('alert')).textContent).toBe(message);
  expect(fetchApi).toHaveBeenCalledOnce();
  expect(screen.getByLabelText('Current path').textContent).toBe('/register');
  expect(screen.getByRole('heading', { name: 'Create an account' })).toBeTruthy();
});
