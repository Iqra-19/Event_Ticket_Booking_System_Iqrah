// Command-line script that creates one admin account from the DEMO_ADMIN_* environment variables.
// Run it with `npm run seed:demo-admin`. It is safe to run again.

import { hash } from 'bcryptjs';
import { registrationInput } from './auth.ts';
import { createDatabasePool } from './database.ts';

// The same validation as public registration applies, so the demo admin needs a strong enough password too.
async function seedDemoAdmin(env: NodeJS.ProcessEnv) {
  const { name, email, password } = await registrationInput.validate({
    name: env.DEMO_ADMIN_NAME?.trim(),
    email: env.DEMO_ADMIN_EMAIL?.trim().toLowerCase(),
    password: env.DEMO_ADMIN_PASSWORD,
  });
  const passwordHash = await hash(password, 10);
  const pool = createDatabasePool(env);

  try {
    const insert = await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')
       ON CONFLICT ON CONSTRAINT users_email_key DO NOTHING`,
      [name, email, passwordHash],
    );
    if (insert.rowCount === 1) {
      console.log('Demo admin created.');
      return;
    }

    // The email is taken. That is fine only if it already belongs to an admin: an existing customer is never
    // promoted by this script.
    const { rows: [existing] } = await pool.query<{ role: string }>('SELECT role FROM users WHERE email = $1', [email]);
    if (existing?.role !== 'admin') throw new Error('Email is unavailable for admin provisioning.');
    console.log('Demo admin already exists.');
  } finally {
    await pool.end();
  }
}

try {
  await seedDemoAdmin(process.env);
} catch {
  console.error('Unable to seed demo admin. Check credentials and database configuration.');
  process.exitCode = 1;
}
