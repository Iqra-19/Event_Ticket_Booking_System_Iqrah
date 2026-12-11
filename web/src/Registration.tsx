import { Field, Form, Formik } from 'formik';
import { useNavigate } from 'react-router-dom';
import { object, string } from 'yup';

const initialValues = { name: '', email: '', password: '' };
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

const fieldClass = 'w-full rounded border border-slate-500 px-3 py-2';
const registrationFields = [
  { name: 'name', label: 'Name', type: 'text', autoComplete: 'name' },
  { name: 'email', label: 'Email', type: 'email', autoComplete: 'email' },
  { name: 'password', label: 'Password', type: 'password', autoComplete: 'new-password' },
] as const;

export default function Registration() {
  const navigate = useNavigate();

  async function submitRegistration(details: typeof initialValues) {
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    if (!baseUrl) return;

    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(details),
    }).catch(() => undefined);

    if (response?.status === 201) navigate('/login');
  }

  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="mb-6 text-2xl font-semibold">Create an account</h1>
      <Formik
        initialValues={initialValues}
        validationSchema={registrationSchema}
        onSubmit={submitRegistration}
      >
        {({ isSubmitting, touched, errors }) => (
          <Form noValidate className="space-y-4">
            {registrationFields.map(({ name, label, type, autoComplete }) => {
              const message = touched[name] && errors[name];
              const errorId = `registration-${name}-error`;
              return (
                <div key={name}>
                  <label className="block">
                    {label}
                    <Field
                      name={name}
                      type={type}
                      autoComplete={autoComplete}
                      required
                      aria-invalid={message ? true : undefined}
                      aria-describedby={message ? errorId : undefined}
                      className={fieldClass}
                    />
                  </label>
                  {message && <p id={errorId} role="alert" className="mt-1 text-sm text-red-700">{message}</p>}
                </div>
              );
            })}
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-60"
            >
              Create account
            </button>
          </Form>
        )}
      </Formik>
    </main>
  );
}
