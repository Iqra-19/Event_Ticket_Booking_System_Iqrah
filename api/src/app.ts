// Express application factory: wires CORS, JSON parsing, the health check and the auth, event and booking routers.
// Dependencies are created lazily so importing this module never opens a database connection.

import cors from 'cors';
import express from 'express';
import type { Pool } from 'pg';
import { createAuthRouter, createRequireAuth, requireAdmin } from './auth.ts';
import { createDatabasePool } from './database.ts';
import { createEventsRouter } from './events/router.ts';
import { createBookingsRouter } from './bookings/router.ts';

/** Builds the API. Tests pass their own pool and signing secret; production reads both from the environment. */
export function createApp(database?: Pool, signingSecret?: string) {
  const app = express();
  // Browsers may call the API only from the configured frontend origin. With no origin set, CORS stays off.
  if (process.env.CLIENT_ORIGIN) {
    app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
  }
  app.use(express.json());

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  // The pool is created on first use, so the health check works without database credentials.
  const getDatabase = () => {
    database ??= createDatabasePool(process.env);
    return database;
  };
  // Under test the secret must be injected, so a stray JWT_SECRET in the environment can never sign test tokens.
  const getSigningSecret = () =>
    signingSecret ?? (process.env.NODE_ENV === 'test' ? undefined : process.env.JWT_SECRET);

  app.use('/api/auth', createAuthRouter(getDatabase, getSigningSecret));
  app.use('/api/events', createEventsRouter(
    getDatabase, createRequireAuth(getDatabase, getSigningSecret), requireAdmin,
  ));
  app.use('/api/bookings', createBookingsRouter(getDatabase, createRequireAuth(getDatabase, getSigningSecret)));

  return app;
}

/** The shared instance used by the server entry point. */
export const app = createApp();
