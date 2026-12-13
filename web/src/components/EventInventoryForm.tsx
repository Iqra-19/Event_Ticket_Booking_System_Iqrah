// Confirmation form for the two inventory actions on an event: add seats, or delete the event.

import { type FormEvent, useId, useState } from 'react';

export type InventoryChange = { mode: 'delete' } | { mode: 'add-seats'; seats: number };

/** The submit guard stops repeat submissions, and an API rejection stays in the form so the admin can adjust it. */
export default function EventInventoryForm({ eventName, currentSeats, mode, onConfirm, onCancel }: {
  eventName: string;
  currentSeats: number;
  mode: InventoryChange['mode'];
  onConfirm: (change: InventoryChange) => Promise<void>;
  onCancel: () => void;
}) {
  const id = useId();
  const [quantity, setQuantity] = useState('');
  const [quantityError, setQuantityError] = useState('');
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const deleting = mode === 'delete';
  const title = deleting ? 'Delete event' : 'Add seats';

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setQuantityError('');
    setActionError('');
    const value = quantity.trim();
    const seats = Number(value);
    if (!deleting && (!/^\d+$/.test(value) || seats < 1 || seats > 2_147_483_647)) {
      setQuantityError('Enter a positive whole seat count.');
      return;
    }
    setSubmitting(true);
    try {
      await onConfirm(deleting ? { mode: 'delete' } : { mode: 'add-seats', seats });
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to complete the event action.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form noValidate aria-labelledby={id} onSubmit={submit} className="mb-6 rounded-lg border border-slate-300 p-4">
      <h2 id={id} className="mb-3 text-lg font-semibold">{title}</h2>
      {deleting ? <p>Delete {eventName} from the catalog?</p> : (
        <>
          <p className="font-medium">{eventName}</p>
          <p className="mb-3 text-sm">Current seats: {currentSeats}</p>
          <label htmlFor={`${id}-quantity`} className="block text-sm font-medium">Seats to add</label>
          <input
            autoFocus
            required
            id={`${id}-quantity`}
            inputMode="numeric"
            value={quantity}
            onChange={(event) => setQuantity(event.currentTarget.value)}
            disabled={submitting}
            aria-invalid={quantityError ? true : undefined}
            aria-describedby={quantityError ? `${id}-error` : undefined}
            className="mt-1 w-full max-w-xs rounded border border-slate-500 px-3 py-2"
          />
          {quantityError && <p id={`${id}-error`} role="alert" className="mt-1 text-sm text-red-700">{quantityError}</p>}
        </>
      )}
      {actionError && <p role="alert" className="mt-3 text-sm text-red-700">{actionError}</p>}
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="submit" disabled={submitting}
          className={`rounded px-4 py-2 font-medium text-white disabled:opacity-60 ${deleting ? 'bg-red-800' : 'bg-slate-900'}`}>
          {submitting ? (deleting ? 'Deleting event…' : 'Adding seats…') : title}
        </button>
        <button type="button" autoFocus={deleting} disabled={submitting} onClick={onCancel}
          className="rounded border border-slate-500 px-4 py-2 disabled:opacity-60">
          Cancel
        </button>
      </div>
    </form>
  );
}
