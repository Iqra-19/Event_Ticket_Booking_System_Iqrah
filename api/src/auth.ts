import { hash, truncates } from 'bcryptjs';
import { Router } from 'express';
import type { Pool } from 'pg';
import { object, string } from 'yup';

type PublicUser = { id: string; name: string; email: string; role: 'customer' };

const registrationInput = object({
  name: string().required().test((value) => [...value].length <= 100),
  email: string().required().email().max(254),
  password: string().required().test((value) => [...value].length >= 15 && !truncates(value)),
}).strict();

export function createAuthRouter(getDatabase: () => Pool): Router {
  const router = Router();

  router.post('/register', async (request, response) => {
    try {
      const { name, email, password } = request.body ?? {};
      const input = await registrationInput.validate({
        name: typeof name === 'string' ? name.trim() : name,
        email: typeof email === 'string' ? email.trim().toLowerCase() : email,
        password,
      });
      const passwordHash = await hash(input.password, 10);

      const { rows: [user] } = await getDatabase().query<PublicUser>(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'customer')
         RETURNING id, name, email, role`,
        [input.name, input.email, passwordHash],
      );

      response.status(201).json({ user });
    } catch {
      response.status(500).json({
        error: { code: 'INTERNAL_ERROR', message: 'Unable to register the customer' },
      });
    }
  });

  return router;
}
