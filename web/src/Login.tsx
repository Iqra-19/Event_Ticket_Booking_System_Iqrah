import { Field, Form, Formik } from 'formik';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { object, string } from 'yup';

const initialValues = { email: '', password: '' };
const passwordEncoder = new TextEncoder();
const loginSchema = object({
  email: string().trim().lowercase().required('Enter an email address.')
    .email('Enter a valid email address.').max(254, 'Use at most 254 characters.'),
  password: string().required('Enter a password.')
    .test('password-byte-length', 'Use at most 72 UTF-8 bytes.', (value) => passwordEncoder.encode(value).length <= 72),
});
const loginFields = [
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'current-password' },
] as const;

export default function Login({ onSignIn }: { onSignIn: (token: string) => void }) {
  const navigate = useNavigate();
  const [submissionError, setSubmissionError] = useState('');

  async function submitLogin(details: typeof initialValues) {
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    if (!baseUrl) return;

    setSubmissionError('');
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(details),
    }).catch(() => undefined);
    if (response?.status === 401) {
      setSubmissionError('Invalid email or password.');
      return;
    }
    if (response?.status !== 200) return;

    const data = await response.json().catch(() => undefined);
    if (typeof data?.token !== 'string' || !data.token) return;
    onSignIn(data.token);
    navigate('/dashboard');
  }

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Sign in</h1>
      <Formik initialValues={initialValues} validationSchema={loginSchema} onSubmit={submitLogin}>
        {({ isSubmitting, touched, errors }) => (
          <Form noValidate className="space-y-4">
            {loginFields.map(({ name, label, type, autoComplete }) => {
              const message = touched[name] && errors[name];
              const errorId = `login-${name}-error`;
              return (
                <div key={name}>
                  <label className="block">
                    {label}
                    <Field name={name} type={type} autoComplete={autoComplete} required
                      aria-invalid={message ? true : undefined}
                      aria-describedby={message ? errorId : undefined}
                      className="w-full rounded border border-slate-500 px-3 py-2" />
                  </label>
                  {message && <p id={errorId} role="alert" className="mt-1 text-sm text-red-700">{message}</p>}
                </div>
              );
            })}
            {submissionError && <p role="alert" className="text-sm text-red-700">{submissionError}</p>}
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
