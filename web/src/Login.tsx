import { Field, Form, Formik } from 'formik';
import { useNavigate } from 'react-router-dom';

const initialValues = { email: '', password: '' };

export default function Login({ onSignIn }: { onSignIn: (token: string) => void }) {
  const navigate = useNavigate();

  async function submitLogin(details: typeof initialValues) {
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    if (!baseUrl) return;

    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(details),
    }).catch(() => undefined);
    if (response?.status !== 200) return;

    const data = await response.json().catch(() => undefined);
    if (typeof data?.token !== 'string' || !data.token) return;
    onSignIn(data.token);
    navigate('/dashboard');
  }

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
      <Formik initialValues={initialValues} onSubmit={submitLogin}>
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            <label className="block">
              Email
              <Field name="email" type="email" autoComplete="email" required
                className="w-full rounded border border-slate-500 px-3 py-2" />
            </label>
            <label className="block">
              Password
              <Field name="password" type="password" autoComplete="current-password" required
                className="w-full rounded border border-slate-500 px-3 py-2" />
            </label>
            <button type="submit" disabled={isSubmitting}
              className="rounded bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-60">
              Sign in
            </button>
          </Form>
        )}
      </Formik>
    </main>
  );
}
