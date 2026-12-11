import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import App from './App';

afterEach(cleanup);

it('WEB-01 shows the Event Ticket Booking app heading', () => {
  render(<App />);

  expect(screen.getByRole('heading', { level: 1, name: 'Event Ticket Booking' })).toBeTruthy();
});
