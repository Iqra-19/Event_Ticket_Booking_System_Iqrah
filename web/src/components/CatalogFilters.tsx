// Event filters: draft values in the form, applied values in the URL query, and the chips that show what is applied.

import { type FormEvent, useId, useState } from 'react';
import { catalogActions, catalogPrimary, catalogSecondary, chip, panel } from '../lib/catalogClasses';
import { offsetTimestamp } from '../lib/eventDateTime';

const filterFields = [
  { name: 'name', label: 'Event name' },
  { name: 'venue', label: 'Venue' },
  { name: 'category', label: 'Category' },
  { name: 'startsFrom', label: 'Start date', type: 'date' },
  { name: 'startsTo', label: 'End date', type: 'date' },
  { name: 'minPrice', label: 'Minimum price (INR)', inputMode: 'decimal' },
  { name: 'maxPrice', label: 'Maximum price (INR)', inputMode: 'decimal' },
] as const;

// Converts a date picked in the browser's time zone to the start of that day, or the last millisecond of it for an end
// date, so "to 20 June" includes events that evening. The result carries an explicit UTC offset.
function localDateBoundary(value: string, endOfDay: boolean) {
  const [year, month, day] = value.split('-').map(Number);
  const boundary = new Date(0);
  boundary.setHours(0, 0, 0, 0);
  boundary.setFullYear(year, month - 1, day + (endOfDay ? 1 : 0));
  return offsetTimestamp(new Date(boundary.getTime() - (endOfDay ? 1 : 0)));
}

/**
 * Keeps what the user is typing (draft) separate from what is applied. Nothing is requested until they apply, and
 * clearing resets both.
 */
export function useCatalogFilters(initialQuery: URLSearchParams | null, load: (query: URLSearchParams | null) => void) {
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(filterFields.map((field) => {
      const applied = initialQuery?.get(field.name) ?? '';
      return [field.name, 'type' in field ? applied.slice(0, 10) : applied];
    })),
  );

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const query = new URLSearchParams();
    for (const field of filterFields) {
      const value = fields.get(field.name);
      if (typeof value !== 'string' || !value.trim()) continue;
      query.set(field.name, 'type' in field ? localDateBoundary(value, field.name === 'startsTo') : value.trim());
    }
    load(query);
  }

  function clear(event?: FormEvent<HTMLFormElement>) {
    event?.preventDefault();
    setDraft({});
    load(null);
  }

  function change(name: string, value: string) {
    setDraft((current) => ({ ...current, [name]: value }));
  }

  return { draft, apply, clear, change };
}

/** On narrow screens the form collapses behind a toggle, while applied filters stay visible as chips. */
export default function CatalogFilters({ query, filters }: {
  query: URLSearchParams | null;
  filters: ReturnType<typeof useCatalogFilters>;
}) {
  const [expanded, setExpanded] = useState(false);
  const formId = useId();
  const appliedFields = filterFields.flatMap((field) => {
    const value = query?.get(field.name);
    return value ? [{ ...field, value: 'type' in field ? value.slice(0, 10) : value }] : [];
  });

  return (
    <section className={`group ${panel} mb-4 p-4`} data-expanded={expanded}>
      <button className={`hidden max-md:inline-flex ${catalogSecondary}`} type="button" aria-expanded={expanded} aria-controls={formId}
        onClick={() => setExpanded((current) => !current)}>
        {expanded ? 'Hide filters' : 'Show filters'}
      </button>
      {appliedFields.length > 0 && (
        <ul className="mb-[0.875rem] flex flex-wrap gap-1.5 max-md:mb-0 max-md:mt-[0.875rem]" aria-label="Applied filters">
          {appliedFields.map(({ name, label, value }) => <li key={name} className={chip}>{label}: {value}</li>)}
        </ul>
      )}
      <form id={formId} onSubmit={filters.apply} onReset={filters.clear}
        className="max-md:mt-[0.875rem] max-md:group-data-[expanded=false]:hidden">
        <fieldset>
          <legend className="mb-[0.65rem] font-bold">Filter events</legend>
          <div className="grid gap-[0.875rem] @[30rem]:grid-cols-2 @[59rem]:grid-cols-4">
            {filterFields.map((field) => (
              <label key={field.name} className="grid min-w-0 gap-1 text-[0.875rem] font-semibold">
                {field.label}
                <input name={field.name} className="min-h-11 w-full min-w-0 rounded-control border border-line-strong px-[0.65rem] py-[0.4rem] font-normal" type={'type' in field ? field.type : 'text'}
                  inputMode={'inputMode' in field ? field.inputMode : undefined}
                  value={filters.draft[field.name] ?? ''}
                  onChange={(event) => filters.change(field.name, event.target.value)} />
              </label>
            ))}
          </div>
        </fieldset>
        <div className={catalogActions}>
          <button type="submit" className={catalogPrimary}>Apply filters</button>
          <button type="reset" className={catalogSecondary}>Clear filters</button>
        </div>
      </form>
    </section>
  );
}
