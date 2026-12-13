import { type FormEvent, useId, useState } from 'react';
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

function localDateBoundary(value: string, endOfDay: boolean) {
  const [year, month, day] = value.split('-').map(Number);
  const boundary = new Date(0);
  boundary.setHours(0, 0, 0, 0);
  boundary.setFullYear(year, month - 1, day + (endOfDay ? 1 : 0));
  return offsetTimestamp(new Date(boundary.getTime() - (endOfDay ? 1 : 0)));
}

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
    <section className="evently-filter-panel" data-expanded={expanded}>
      <button className="evently-filter-toggle" type="button" aria-expanded={expanded} aria-controls={formId}
        onClick={() => setExpanded((current) => !current)}>
        {expanded ? 'Hide filters' : 'Show filters'}
      </button>
      {appliedFields.length > 0 && (
        <ul className="evently-applied-filters" aria-label="Applied filters">
          {appliedFields.map(({ name, label, value }) => <li key={name}>{label}: {value}</li>)}
        </ul>
      )}
      <form id={formId} onSubmit={filters.apply} onReset={filters.clear}>
        <fieldset>
          <legend>Filter events</legend>
          <div className="evently-filter-fields">
            {filterFields.map((field) => (
              <label key={field.name}>
                {field.label}
                <input name={field.name} type={'type' in field ? field.type : 'text'}
                  inputMode={'inputMode' in field ? field.inputMode : undefined}
                  value={filters.draft[field.name] ?? ''}
                  onChange={(event) => filters.change(field.name, event.target.value)} />
              </label>
            ))}
          </div>
        </fieldset>
        <div className="evently-catalog-actions">
          <button type="submit" className="evently-catalog-primary">Apply filters</button>
          <button type="reset" className="evently-catalog-secondary">Clear filters</button>
        </div>
      </form>
    </section>
  );
}
