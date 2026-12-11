import { Field, Form, Formik } from 'formik';
import { useNavigate } from 'react-router-dom';
import { object, string } from 'yup';

const initialValues = { name: '', email: '', password: '' };
const registrationSchema = object({
  name: string().trim().required(),
  email: string().trim().email().required(),
  password: string().required(),
});

const fieldClass = 'w-full rounded border border-slate-500 px-3 py-2';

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
        {({ isSubmitting }) => (
          <Form className="space-y-4">
            <label className="block">
              Name
              <Field name="name" autoComplete="name" required className={fieldClass} />
            </label>
            <label className="block">
              Email
              <Field name="email" type="email" autoComplete="email" required className={fieldClass} />
            </label>
            <label className="block">
              Password
              <Field
                name="password"
                type="password"
                autoComplete="new-password"
                required
                className={fieldClass}
              />
            </label>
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
