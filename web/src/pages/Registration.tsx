// Registration screen: validates the form and creates a customer account, then sends the user to sign in.

import { Field, Form, Formik } from 'formik';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { object, string } from 'yup';
import AuthLayout from '../layouts/AuthLayout';
import { authForm, authInput, authLabel, authSubmit, fieldError, submissionError as submissionErrorClass } from '../lib/authClasses';
import { useAuthSubmission } from '../hooks/useAuthSubmission';

const initialValues = { name: '', email: '', password: '' };
const registrationFailure = 'Unable to create your account. Try again.';
const passwordEncoder = new TextEncoder();
const registrationSchema = object({
  name: string().trim().required('Enter a name.')
    .test('name-length', 'Use at most 100 characters.', (value) => [...value].length <= 100),
  email: string().trim().lowercase().required('Enter an email address.')
    .email('Enter a valid email address.').max(254, 'Use at most 254 characters.'),
  password: string().required('Enter a password.')
    .test('password-length', 'Use at least 15 characters and at most 72 UTF-8 bytes.',
      (value) => [...value].length >= 15 && passwordEncoder.encode(value).length <= 72),
});

const registrationFields = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
] as const;

export default function Registration() {
  const navigate = useNavigate();
  const [submissionError, setSubmissionError] = useState('');
  const { pending, submit } = useAuthSubmission(submitRegistration);

  async function submitRegistration(details: typeof initialValues) {
    setSubmissionError('');
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    if (!baseUrl) {
      setSubmissionError(registrationFailure);
      return;
    }

    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(details),
    }).catch(() => undefined);

    if (response?.status === 201) {
      navigate('/login');
      return;
    }

    if (response?.status === 409) {
      const body = await response.json().catch(() => undefined);
      if (body?.error?.code === 'EMAIL_EXISTS') {
        setSubmissionError('An account already exists for this email address.');
        return;
      }
    }

    setSubmissionError(registrationFailure);
  }

  return (
    <AuthLayout title="Create an account" switchPrompt="Already have an account?" switchTo="/login" switchLabel="Sign in">
      <Formik
        initialValues={initialValues}
        validationSchema={registrationSchema}
        onSubmit={submit}
      >
        {({ isSubmitting, touched, errors }) => (
          <Form noValidate className={authForm}>
            {registrationFields.map(({ name, label, type, autoComplete }) => {
              const message = touched[name] && errors[name];
              const errorId = `registration-${name}-error`;
              return (
                <div key={name}>
                  <label className={authLabel}>
                    {label}
                    <Field
                      name={name}
                      type={type}
                      autoComplete={autoComplete}
                      required
                      className={authInput}
                      aria-invalid={message ? true : undefined}
                      aria-describedby={message ? errorId : undefined}
                    />
                  </label>
                  {message && <p id={errorId} role="alert" className={fieldError}>{message}</p>}
                </div>
              );
            })}
            {submissionError && <p role="alert" className={submissionErrorClass}>{submissionError}</p>}
            <button
              type="submit"
              className={authSubmit}
              disabled={pending || isSubmitting}
            >
              {pending ? 'Creating account…' : 'Create account'}
            </button>
          </Form>
        )}
      </Formik>
    </AuthLayout>
  );
}
