import cors from 'cors';
import express from 'express';
import type { Pool } from 'pg';
import { createAuthRouter } from './auth.ts';
import { createDatabasePool } from './database.ts';

export function createApp(database?: Pool, signingSecret?: string) {
  const app = express();
  if (process.env.CLIENT_ORIGIN) {
    app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
  }
  app.use(express.json());

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' });
  });

  app.use('/api/auth', createAuthRouter(
    () => {
      database ??= createDatabasePool(process.env);
      return database;
    },
    () => signingSecret ?? (process.env.NODE_ENV === 'test' ? undefined : process.env.JWT_SECRET),
  ));

  return app;
}

export const app = createApp();
