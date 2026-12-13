// Sign-in screen: validates the form, posts to the login endpoint and hands the token to the app session.

import { Field, Form, Formik } from 'formik';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { object, string } from 'yup';
import AuthLayout from '../layouts/AuthLayout';
import { authForm, authInput, authLabel, authSubmit, fieldError, submissionError as submissionErrorClass } from '../lib/authClasses';
import { useAuthSubmission } from '../hooks/useAuthSubmission';

const initialValues = { email: '', password: '' };
const loginFailure = 'Unable to sign in. Try again.';
const passwordEncoder = new TextEncoder();
// Matches the API's limits. bcrypt only reads 72 bytes, so longer passwords are rejected up front.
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
  const { pending, submit } = useAuthSubmission(submitLogin);

  async function submitLogin(details: typeof initialValues) {
    setSubmissionError('');
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    if (!baseUrl) {
      setSubmissionError(loginFailure);
      return;
    }

    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(details),
    }).catch(() => undefined);
    // One message for every credential failure, so the screen never reveals whether an email is registered.
    if (response?.status === 401) {
      setSubmissionError('Invalid email or password.');
      return;
    }
    if (response?.status !== 200) {
      setSubmissionError(loginFailure);
      return;
    }

    const data = await response.json().catch(() => undefined);
    if (typeof data?.token !== 'string' || !data.token) {
      setSubmissionError(loginFailure);
      return;
    }
    onSignIn(data.token);
    navigate('/dashboard');
  }

  return (
    <AuthLayout title="Sign in" switchPrompt="New to Evently?" switchTo="/register" switchLabel="Create an account">
      <Formik initialValues={initialValues} validationSchema={loginSchema} onSubmit={submit}>
        {({ isSubmitting, touched, errors }) => (
          <Form noValidate className={authForm}>
            {loginFields.map(({ name, label, type, autoComplete }) => {
              const message = touched[name] && errors[name];
              const errorId = `login-${name}-error`;
              return (
                <div key={name}>
                  <label className={authLabel}>
                    {label}
                    <Field name={name} type={type} autoComplete={autoComplete} required className={authInput}
                      aria-invalid={message ? true : undefined}
                      aria-describedby={message ? errorId : undefined} />
                  </label>
                  {message && <p id={errorId} role="alert" className={fieldError}>{message}</p>}
                </div>
              );
            })}
            {submissionError && <p role="alert" className={submissionErrorClass}>{submissionError}</p>}
            <button type="submit" className={authSubmit} disabled={pending || isSubmitting}>
              {pending ? 'Signing in…' : 'Sign in'}
            </button>
          </Form>
        )}
      </Formik>
    </AuthLayout>
  );
}
