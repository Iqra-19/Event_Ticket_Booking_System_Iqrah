import cors from 'cors';
import express from 'express';
import type { Pool } from 'pg';
import { createAuthRouter, createRequireAuth, requireAdmin } from './auth.ts';
import { createDatabasePool } from './database.ts';
import { createEventsRouter } from './events/router.ts';
import { createBookingsRouter } from './bookings/router.ts';

export function createApp(database?: Pool, signingSecret?: string) {
  const app = express();
  if (process.env.CLIENT_ORIGIN) {
    app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
  }
  app.use(express.json());

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  const getDatabase = () => {
    database ??= createDatabasePool(process.env);
    return database;
  };
  const getSigningSecret = () =>
    signingSecret ?? (process.env.NODE_ENV === 'test' ? undefined : process.env.JWT_SECRET);

  app.use('/api/auth', createAuthRouter(getDatabase, getSigningSecret));
  app.use('/api/events', createEventsRouter(
    getDatabase, createRequireAuth(getDatabase, getSigningSecret), requireAdmin,
  ));
  app.use('/api/bookings', createBookingsRouter(getDatabase, createRequireAuth(getDatabase, getSigningSecret)));

  return app;
}

export const app = createApp();
