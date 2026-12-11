import cors from 'cors';
import express from 'express';

export const app = express();
if (process.env.CLIENT_ORIGIN) {
  app.use(cors({ origin: process.env.CLIENT_ORIGIN }));
}
app.use(express.json());
