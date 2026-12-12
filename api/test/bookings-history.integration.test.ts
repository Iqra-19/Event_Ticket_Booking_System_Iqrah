import request from 'supertest';
import { expect, test } from 'vitest';
import { createApp } from '../src/app.ts';
import { bookingFixtures, createAccount, createEvent } from './support/booking-fixtures.ts';

test('Story 5 T011 lists only the signed-in customer bookings in stable order', async () => {
  const fixtures = bookingFixtures();
  try {
    const [customer, outsider] = await Promise.all([createAccount(fixtures), createAccount(fixtures)]);
    const firstStart = new Date('2030-01-03T15:00:00.000Z');
    const secondStart = new Date('2030-02-03T15:00:00.000Z');
    const firstEvent = await createEvent(fixtures, 3, 50000, firstStart);
    const secondEvent = await createEvent(fixtures, 2, 50000, secondStart);
    const recent = '2026-10-02T12:00:00.000Z';
    const earlier = '2026-10-01T12:00:00.000Z';

    async function seed(userId: string, eventId: string, bookedAt: string) {
      const { rows: [{ id }] } = await fixtures.pool.query<{ id: string }>(
        `INSERT INTO bookings (user_id, event_id, tickets, unit_price_paise, total_price_paise, booked_at)
         VALUES ($1, $2, 2, 50000, 100000, $3) RETURNING id`,
        [userId, eventId, bookedAt],
      );
      return id;
    }

    const oldId = await seed(customer.id, firstEvent, earlier);
    const tied = [
      { id: await seed(customer.id, firstEvent, recent), eventId: firstEvent, startsAt: firstStart.toISOString() },
      { id: await seed(customer.id, secondEvent, recent), eventId: secondEvent, startsAt: secondStart.toISOString() },
    ].sort((first, second) => first.id < second.id ? -1 : 1);
    await seed(outsider.id, secondEvent, recent);

    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .get('/api/bookings/me').set('Authorization', `Bearer ${customer.token}`);
    expect(response.status).toBe(200);
    const details = {
      userId: customer.id, tickets: 2, unitPrice: '500.00', totalPrice: '1000.00', status: 'confirmed',
      eventName: 'Booking test event', venue: 'Hall',
    };
    expect(response.body).toEqual({ bookings: [
      ...tied.map((booking) => ({ ...booking, ...details, bookedAt: recent })),
      { ...details, id: oldId, eventId: firstEvent, startsAt: firstStart.toISOString(), bookedAt: earlier },
    ] });
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T011 returns an empty list for a customer with no bookings', async () => {
  const fixtures = bookingFixtures();
  try {
    const customer = await createAccount(fixtures);
    const response = await request(createApp(fixtures.pool, fixtures.signingSecret))
      .get('/api/bookings/me').set('Authorization', `Bearer ${customer.token}`);
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ bookings: [] });
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T011 keeps booking history private without a valid token', async () => {
  const fixtures = bookingFixtures();
  try {
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    for (const token of [undefined, 'invalid-token']) {
      const call = client.get('/api/bookings/me');
      if (token) call.set('Authorization', `Bearer ${token}`);
      const response = await call;
      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: { code: 'UNAUTHENTICATED', message: expect.stringMatching(/\S/) } });
    }
  } finally {
    await fixtures.close();
  }
}, 60_000);

test('Story 5 T012 keeps saved prices and statuses after event details change', async () => {
  const fixtures = bookingFixtures();
  try {
    const [customer, admin] = await Promise.all([createAccount(fixtures), createAccount(fixtures, 'admin')]);
    const eventId = await createEvent(fixtures, 5);
    const pastStart = new Date(Date.now() - 60_000);
    const pastEventId = await createEvent(fixtures, 5, 25000, pastStart);
    const { rows: [{ id: cancelledId }] } = await fixtures.pool.query<{ id: string }>(
      `INSERT INTO bookings (user_id, event_id, tickets, unit_price_paise, total_price_paise, booked_at, status)
       VALUES ($1, $2, 1, 25000, 25000, $3, 'cancelled') RETURNING id`,
      [customer.id, pastEventId, new Date(pastStart.getTime() - 60_000)],
    );
    const client = request(createApp(fixtures.pool, fixtures.signingSecret));
    const booking = await client.post(`/api/events/${eventId}/book`)
      .set('Authorization', `Bearer ${customer.token}`).send({ tickets: 2 });
    expect(booking.status).toBe(201);
    const editedStart = new Date(Date.now() + 7_200_000).toISOString();
    const edit = await client.put(`/api/events/${eventId}`).set('Authorization', `Bearer ${admin.token}`).send({
      eventCode: fixtures.uniqueEventCode(), name: 'Rescheduled show', venue: 'New hall', category: 'Music',
      startsAt: editedStart, ticketPrice: '700.00',
    });
    expect(edit.status).toBe(200);
    expect(edit.body.event.ticketPrice).toBe('700.00');

    const history = await client.get('/api/bookings/me').set('Authorization', `Bearer ${customer.token}`);
    expect(history.status).toBe(200);
    expect(history.body.bookings).toHaveLength(2);
    expect(history.body.bookings).toMatchObject([
      {
        id: booking.body.booking.id, eventId, eventName: 'Rescheduled show', venue: 'New hall',
        startsAt: editedStart, tickets: 2, unitPrice: '500.00', totalPrice: '1000.00', status: 'confirmed',
      },
      {
        id: cancelledId, eventId: pastEventId, startsAt: pastStart.toISOString(),
        unitPrice: '250.00', totalPrice: '250.00', status: 'cancelled',
      },
    ]);
  } finally {
    await fixtures.close();
  }
}, 60_000);
