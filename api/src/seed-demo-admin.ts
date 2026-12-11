import { hash } from 'bcryptjs';
import { registrationInput } from './auth.ts';
import { createDatabasePool } from './database.ts';

async function seedDemoAdmin(env: NodeJS.ProcessEnv) {
  const { name, email, password } = await registrationInput.validate({
    name: env.DEMO_ADMIN_NAME?.trim(),
    email: env.DEMO_ADMIN_EMAIL?.trim().toLowerCase(),
    password: env.DEMO_ADMIN_PASSWORD,
  });
  const passwordHash = await hash(password, 10);
  const pool = createDatabasePool(env);

  try {
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'admin')`,
      [name, email, passwordHash],
    );
    console.log('Demo admin created.');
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
