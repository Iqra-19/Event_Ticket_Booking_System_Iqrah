// Authentication: account registration, sign-in with signed JWTs, and the middleware that protects other routes.
// Tokens carry only the account id. The role is always read from the database, never trusted from the token.

import { compare, hash, truncates } from 'bcryptjs';
import { Router, type RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import type { Pool } from 'pg';
import { mixed, object, string, ValidationError } from 'yup';

type PublicUser = { id: string; name: string; email: string; role: 'customer' | 'admin' };
type StoredUser = PublicUser & { password_hash: string };

const accountIdPattern = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;

// Compared against when the email is unknown, so an unknown email and a wrong password take the same time
// and cannot be told apart. Generated from a discarded random value with the same bcrypt cost as registration.
const dummyPasswordHash = '$2b$10$cE1npfAmfXrcKWkwKWQN9OVOj7ZghDM.h.62sUApq2N6Hk9m9Jk3a';

const accountEmailInput = string()
  .typeError('Email must be text.')
  .required('Enter an email address.')
  .email('Enter a valid email address.')
  .max(254, 'Use at most 254 characters.');

// Validation for registration. bcrypt silently ignores bytes beyond 72, so longer passwords are rejected
// instead of being truncated. The role may not be supplied: the server decides it.
export const registrationInput = object({
  name: string()
    .typeError('Name must be text.')
    .required('Enter a name.')
    .test('name-length', 'Use at most 100 characters.', (value) => [...value].length <= 100),
  email: accountEmailInput,
  password: string()
    .typeError('Password must be text.')
    .required('Enter a password.')
    .test('password-length', 'Use at least 15 characters and at most 72 UTF-8 bytes.',
      (value) => [...value].length >= 15 && !truncates(value)),
  role: mixed().nullable().test('server-assigned-role', 'The server assigns the account role.',
    (value) => value === undefined),
}).strict();

const loginInput = object({
  email: accountEmailInput,
  password: string()
    .typeError('Password must be text.')
    .required('Enter a password.')
    .test('password-byte-length', 'Use at most 72 UTF-8 bytes.', (value) => !truncates(value)),
}).strict();

// Returns the account id from a valid Bearer token, or undefined. The algorithm is pinned to HS256 so a token
// cannot pick a weaker one, and tokens without an expiry or with a malformed subject are refused.
function readTokenSubject(authorization: string | undefined, secret: string | undefined): string | undefined {
  const token = authorization?.match(/^Bearer +(\S+)$/i)?.[1];
  if (!token || !secret?.trim()) return;

  try {
    const claims = jwt.verify(token, secret, { algorithms: ['HS256'] });
    if (typeof claims === 'string' || typeof claims.exp !== 'number'
      || typeof claims.sub !== 'string' || !accountIdPattern.test(claims.sub)) return;

    return claims.sub;
  } catch {
    return undefined;
  }
}

/**
 * Middleware that requires a valid token and loads the account from the database on every request.
 * Because the role is read fresh, demoting or deleting an account takes effect immediately.
 */
export function createRequireAuth(getDatabase: () => Pool, getSigningSecret: () => string | undefined): RequestHandler {
  return async (request, response, next) => {
    const subject = readTokenSubject(request.get('Authorization'), getSigningSecret());

    try {
      const user = subject ? (await getDatabase().query<PublicUser>(
        'SELECT id, name, email, role FROM users WHERE id = $1',
        [subject],
      )).rows[0] : undefined;

      if (!user) {
        response.status(401).json({
          error: { code: 'UNAUTHENTICATED', message: 'Authentication is required.' },
        });
        return;
      }

      response.locals.user = user;
      next();
    } catch {
      response.status(500).json({
        error: { code: 'INTERNAL_ERROR', message: 'Unable to resolve the account.' },
      });
    }
  };
}

/** Runs after the auth middleware and rejects any account that is not an admin. */
export const requireAdmin: RequestHandler = (_request, response, next) => {
  if (response.locals.user?.role !== 'admin') {
    response.status(403).json({ error: { code: 'FORBIDDEN', message: 'Admin access is required.' } });
    return;
  }
  next();
};

/** Public routes to register and sign in, plus a protected route that returns the current account. */
export function createAuthRouter(getDatabase: () => Pool, getSigningSecret: () => string | undefined): Router {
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
      // Public registration always creates a customer. Admin accounts are only created by the seed script.
      const passwordHash = await hash(input.password, 10);

      const { rows: [user] } = await getDatabase().query<PublicUser>(
        `INSERT INTO users (name, email, password_hash, role)
         VALUES ($1, $2, $3, 'customer')
         -- Insert-or-skip in one statement: two simultaneous sign-ups cannot both create the same email.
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

  router.post('/login', async (request, response) => {
    try {
      const { email, password } = request.body ?? {};
      const input = await loginInput.validate({
        email: typeof email === 'string' ? email.trim().toLowerCase() : email,
        password,
      }, { abortEarly: false });
      const { rows: [account] } = await getDatabase().query<StoredUser>(
        'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
        [input.email],
      );
      // Always run a password comparison, even for an unknown email, and return one generic error for both cases.
      const passwordMatches = await compare(input.password, account?.password_hash ?? dummyPasswordHash);
      if (!account || !passwordMatches) {
        response.status(401).json({
          error: { code: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' },
        });
        return;
      }

      const secret = getSigningSecret();
      if (!secret?.trim()) throw new Error('JWT_SECRET is required');

      const { id, name, email: accountEmail, role } = account;
      // One-hour token that holds only the account id.
      const token = jwt.sign({}, secret, { algorithm: 'HS256', subject: id, expiresIn: 3600 });
      response.status(200).json({ token, user: { id, name, email: accountEmail, role } });
    } catch (error) {
      if (error instanceof ValidationError) {
        const fields = Object.fromEntries(error.inner.map(({ path, message }) => [path, message]));
        response.status(400).json({
          error: { code: 'VALIDATION_ERROR', message: 'Check your sign-in details.', fields },
        });
        return;
      }
      response.status(500).json({
        error: { code: 'INTERNAL_ERROR', message: 'Unable to sign in' },
      });
    }
  });

  router.get('/me', createRequireAuth(getDatabase, getSigningSecret), (_request, response) => {
    response.json({ user: response.locals.user });
  });

  return router;
}
