import { hash, truncates } from 'bcryptjs';
import { Router } from 'express';
import type { Pool } from 'pg';
import { mixed, object, string, ValidationError } from 'yup';

type PublicUser = { id: string; name: string; email: string; role: 'customer' };

const registrationInput = object({
  name: string()
    .typeError('Name must be text.')
    .required('Enter a name.')
    .test('name-length', 'Use at most 100 characters.', (value) => [...value].length <= 100),
  email: string()
    .typeError('Email must be text.')
    .required('Enter an email address.')
    .email('Enter a valid email address.')
    .max(254, 'Use at most 254 characters.'),
  password: string()
    .typeError('Password must be text.')
    .required('Enter a password.')
    .test('password-length', 'Use at least 15 characters and at most 72 UTF-8 bytes.',
      (value) => [...value].length >= 15 && !truncates(value)),
  role: mixed().nullable().test('server-assigned-role', 'The server assigns the account role.',
    (value) => value === undefined),
}).strict();

export function createAuthRouter(getDatabase: () => Pool): Router {
  const router = Router();

  router.post('/register', async (request, response) => {
    try {
      const { name, email, password, role } = request.body ?? {};
      const input = await registrationInput.validate({
        name: typeof name === 'string' ? name.trim() : name,
        email: typeof email === 'string' ? email.trim().toLowerCase() : email,
        password,
        role,
      }, { abortEarly: false });
      const passwordHash = await hash(input.password, 10);

      const { rows: [user] } = await getDatabase().query<PublicUser>(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'customer')
         ON CONFLICT ON CONSTRAINT users_email_key DO NOTHING
         RETURNING id, name, email, role`,
        [input.name, input.email, passwordHash],
      );

      if (!user) {
        response.status(409).json({
          error: { code: 'EMAIL_EXISTS', message: 'An account already exists for this email address.' },
        });
        return;
      }

      response.status(201).json({ user });
    } catch (error) {
      if (error instanceof ValidationError) {
        const fields = Object.fromEntries(error.inner.map(({ path, message }) => [path, message]));
        response.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Check your registration details.', fields },
        });
        return;
      }
      response.status(500).json({
        error: { code: 'INTERNAL_ERROR', message: 'Unable to register the customer' },
      });
    }
  });

  return router;
}
