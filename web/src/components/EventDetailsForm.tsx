// Form for creating or editing an event's details. Creation also asks for the initial seat count.

import { Field, Form, Formik } from 'formik';
import { useEffect, useId, useState } from 'react';
import { object, string } from 'yup';
import { localDateTime, offsetTimestamp } from '../lib/eventDateTime';

export type EventDetails = {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  startsAt: string;
  ticketPrice: string;
};

const detailFields = {
  eventCode: string().trim().required('Enter an event code.'),
  name: string().trim().required('Enter an event name.'),
  venue: string().trim().required('Enter a venue.'),
  category: string().trim().required('Enter a category.'),
  startsAt: string().required('Enter a start date and time.')
    .test('local-time', 'Enter a valid local start date and time.', (value) => {
      if (!value) return true;
      const instant = new Date(value);
      return Number.isFinite(instant.getTime())
        && Date.parse(`${value}Z`) === Date.parse(`${localDateTime(instant)}Z`);
    }),
  ticketPrice: string().trim().required('Enter a ticket price.')
    .matches(/^\d+(?:\.\d{1,2})?$/, 'Enter an INR amount with up to two decimal places.')
    .test('price-limit', 'Enter a ticket price no greater than ₹21,474,836.47.', (value) =>
      !value || Number.isNaN(Number(value)) || Number(value) <= 21_474_836.47),
};
const detailsSchema = object(detailFields);

// Creation is stricter: the start must be a future minute, and the length limits match what the API accepts.
const createSchema = detailsSchema.shape({
  eventCode: detailFields.eventCode.max(50, 'Use at most 50 characters.'),
  name: detailFields.name.max(150, 'Use at most 150 characters.'),
  venue: detailFields.venue.max(200, 'Use at most 200 characters.'),
  category: detailFields.category.max(80, 'Use at most 80 characters.'),
  startsAt: detailFields.startsAt
    .matches(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/, 'Enter the start time using hours and minutes.')
    .test(
    'future-start', 'Enter a start date and time in the future.', (value) => {
      const instant = Date.parse(value);
      return !Number.isFinite(instant) || instant > Date.now();
    },
  ),
  availableSeats: string().trim().required('Enter the initial seat count.')
    .matches(/^\d+$/, 'Enter a nonnegative whole seat count.')
    .test('seat-limit', 'Enter at most 2,147,483,647 initial seats.', (value) =>
      !value || Number.isNaN(Number(value)) || Number(value) <= 2_147_483_647),
});

const fields = [
  { name: 'eventCode', label: 'Event code' },
  { name: 'name', label: 'Event name' },
  { name: 'venue', label: 'Venue' },
  { name: 'category', label: 'Category' },
  { name: 'startsAt', label: 'Start date and time', type: 'datetime-local' },
  { name: 'ticketPrice', label: 'Ticket price (INR)', inputMode: 'decimal' },
  { name: 'availableSeats', label: 'Initial seats', inputMode: 'numeric' },
] as const;

const minuteMs = 60_000;

// The earliest start offered to new events, so a start can never be "now" or in the past by the time it is saved.
function nextMinute(now: number) {
  return now - now % minuteMs + minuteMs;
}

/**
 * Edits keep the event's original timestamp unchanged unless the start was changed, preserving its seconds and
 * milliseconds. Seat availability is never edited here: it only changes through bookings and the add-seats action.
 */
export default function EventDetailsForm({ event, onSave, onCancel }: {
  event?: EventDetails;
  onSave: (details: EventDetails & { availableSeats?: number }) => Promise<void>;
  onCancel: () => void;
}) {
  const headingId = useId();
  const isCreating = !event;
  const [minimumStart, setMinimumStart] = useState(() => nextMinute(Date.now()));

  useEffect(() => {
    if (!isCreating) return;
    let timer: number;

    function updateMinimum() {
      window.clearTimeout(timer);
      const now = Date.now();
      const minimum = nextMinute(now);
      setMinimumStart(minimum);
      timer = window.setTimeout(updateMinimum, minimum - now);
    }

    updateMinimum();
    window.addEventListener('focus', updateMinimum);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('focus', updateMinimum);
    };
  }, [isCreating]);

  const originalStart = event ? new Date(event.startsAt) : null;
  const initialValues = {
    eventCode: event?.eventCode ?? '',
    name: event?.name ?? '',
    venue: event?.venue ?? '',
    category: event?.category ?? '',
    startsAt: originalStart ? localDateTime(originalStart) : '',
    ticketPrice: event?.ticketPrice ?? '',
    availableSeats: '',
  };

  return (
    <Formik
      initialValues={initialValues}
      validationSchema={event ? detailsSchema : createSchema}
      onSubmit={async (values, { setStatus }) => {
        setStatus(undefined);
        const unchangedStart = originalStart && Date.parse(`${values.startsAt}Z`) === Date.parse(`${initialValues.startsAt}Z`);
        try {
          await onSave({
            eventCode: values.eventCode.trim(),
            name: values.name.trim(),
            venue: values.venue.trim(),
            category: values.category.trim(),
            startsAt: offsetTimestamp(unchangedStart ? originalStart : new Date(values.startsAt), isCreating ? 'minute' : 'millisecond'),
            ticketPrice: values.ticketPrice.trim(),
            ...(event ? {} : { availableSeats: Number(values.availableSeats) }),
          });
        } catch (error) {
          setStatus(error instanceof Error ? error.message : 'Unable to save the event.');
        }
      }}
    >
      {({ errors, touched, isSubmitting, status }) => (
        <Form noValidate aria-labelledby={headingId} className="mb-6 rounded-lg border border-slate-300 p-4">
          <h2 id={headingId} className="mb-3 text-lg font-semibold">{event ? 'Edit event' : 'Create event'}</h2>
          {event && <p className="mb-3 text-sm font-medium">Editing {event.eventCode} · {event.name}</p>}
          <fieldset disabled={isSubmitting} className="grid gap-3 sm:grid-cols-2">
            {fields.filter(({ name }) => !event || name !== 'availableSeats').map((field) => {
              const message = touched[field.name] && errors[field.name];
              const inputId = `${headingId}-${field.name}`;
              return (
                <div key={field.name} className="min-w-0">
                  <label htmlFor={inputId} className="block text-sm font-medium">{field.label}</label>
                  <Field
                    id={inputId}
                    name={field.name}
                    type={'type' in field ? field.type : 'text'}
                    step={field.name === 'startsAt' ? (isCreating ? 60 : 0.001) : undefined}
                    min={isCreating && field.name === 'startsAt' ? localDateTime(new Date(minimumStart)).slice(0, 16) : undefined}
                    inputMode={'inputMode' in field ? field.inputMode : undefined}
                    autoFocus={field.name === 'name'}
                    required
                    aria-invalid={message ? true : undefined}
                    aria-describedby={message ? `${inputId}-error` : undefined}
                    className="mt-1 w-full rounded border border-slate-500 px-3 py-2"
                  />
                  {message && <p id={`${inputId}-error`} className="mt-1 text-sm text-red-700">{message}</p>}
                </div>
              );
            })}
          </fieldset>
          {status && <p role="alert" className="mt-3 text-sm text-red-700">{status}</p>}
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="submit" disabled={isSubmitting}
              className="rounded bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-60">
              {isSubmitting ? 'Saving event…' : 'Save event'}
            </button>
            <button type="button" onClick={onCancel} disabled={isSubmitting}
              className="rounded border border-slate-500 px-4 py-2 disabled:opacity-60">
              Cancel
            </button>
          </div>
        </Form>
      )}
    </Formik>
  );
}
