// Admin event management: the filtered catalog table with Edit, Add seats and Delete, and the form workspace beside it.

import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { formatBookingPrice } from '../lib/bookingPrice';
import CatalogFilters, { useCatalogFilters } from '../components/CatalogFilters';
import CatalogResults from '../components/CatalogResults';
import EventAdminGate from '../components/EventAdminGate';
import type { CatalogNavigation } from '../lib/catalogNavigation';
import { catalogHeading, catalogPage, catalogPrimary, catalogTitle } from '../lib/catalogClasses';
import EventDetailsForm, { type EventDetails } from '../components/EventDetailsForm';
import EventInventoryForm, { type InventoryChange } from '../components/EventInventoryForm';
import { useAccountProfile } from '../context/EventPermissions';
import { type EventSession, writeEvent } from '../lib/eventWrite';
import { type CatalogEvent, useCatalog } from '../hooks/useCatalog';

// Below 52rem of container width the table turns into one labelled card per event.
const narrow = {
  table: '@max-[52rem]:block @max-[52rem]:border-0 @max-[52rem]:bg-transparent',
  head: '@max-[52rem]:absolute @max-[52rem]:size-px @max-[52rem]:overflow-hidden @max-[52rem]:whitespace-nowrap @max-[52rem]:[clip-path:inset(50%)]',
  row: '@max-[52rem]:mb-3 @max-[52rem]:grid @max-[52rem]:gap-[0.4rem] @max-[52rem]:rounded-panel @max-[52rem]:border @max-[52rem]:border-line @max-[52rem]:bg-white @max-[52rem]:p-[0.875rem]',
};
const headCell = 'border-b border-line bg-[#eee8f9] p-3 font-bold';
const fieldLabel = 'hidden text-muted @max-[52rem]:mr-1.5 @max-[52rem]:inline-block @max-[52rem]:min-w-24';
const rowAction =
  'min-h-10 rounded-[0.45rem] border border-[#a895c6] px-[0.55rem] py-[0.3rem] font-[650] hover:bg-lavender @max-[52rem]:min-h-11';
// Data cells divide rows with a top border, except on narrow screens where each row is its own card.
const cell = (index: number) =>
  `p-3 align-middle @max-[52rem]:block @max-[52rem]:border-0 @max-[52rem]:p-0 ${index > 0 ? 'border-t border-line @max-[52rem]:border-t-0' : ''}`;

const startFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

type EventEditor = { mode: 'edit'; event: CatalogEvent };
type InventoryEditor = { mode: InventoryChange['mode']; event: CatalogEvent };
type EventAction = EventEditor | InventoryEditor;

/** Creation (/events/new) reuses the same workspace, so the table stays visible next to the form on wide screens. */
export default function ManageEvents(session: EventSession) {
  const { state } = useLocation();
  const { filters, created } = (state ?? {}) as CatalogNavigation;

  return (
    <EventAdminGate title="Manage events" filters={filters}>
      <ManagementCatalog session={session} initialFilters={filters} created={created} />
    </EventAdminGate>
  );
}

export function ManagementCatalog({ session, initialFilters, created, creating = false }: {
  session: EventSession;
  initialFilters?: string | null;
  created?: boolean;
  creating?: boolean;
}) {
  const navigate = useNavigate();
  const { revokeAdminAccess } = useAccountProfile();
  const { catalog, query, load, refresh } = useCatalog(session, initialFilters);
  const appliedFilters = query?.toString() || null;
  const filters = useCatalogFilters(query, (nextQuery) => {
    load(nextQuery);
    const nextFilters = nextQuery?.toString() || null;
    if (nextFilters !== appliedFilters) {
      navigate('/events/manage', { replace: true, state: { filters: nextFilters } satisfies CatalogNavigation });
    }
  });
  const [action, setAction] = useState<EventAction | null>(null);
  const [notice, setNotice] = useState(created ? 'Event created.' : '');
  // True while any write is in flight. Row actions are disabled so a second action cannot start for the same event.
  const [writing, setWriting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const returnFocus = useRef(false);

  useEffect(() => {
    if (created) heading.current?.focus();
  }, [created]);

  // When a form closes, focus goes back to the control that opened it, or to the heading if that row has gone.
  useEffect(() => {
    if (action || !returnFocus.current) return;
    returnFocus.current = false;
    if (trigger.current?.isConnected) trigger.current.focus();
    else heading.current?.focus();
  }, [action]);

  function openAction(nextAction: EventAction, opener: HTMLElement) {
    trigger.current = opener;
    setNotice('');
    setAction(nextAction);
  }

  function closeAction() {
    returnFocus.current = true;
    setAction(null);
  }

  async function applyEventWrite(
    currentAction: EventAction,
    message: (body: unknown) => string,
    options: Omit<Parameters<typeof writeEvent>[1], 'onSaved'>,
  ) {
    let saved: unknown;
    setWriting(true);
    try {
      const result = await writeEvent(session, { ...options, onSaved: (body) => { saved = body; } });
      if (result === 'forbidden') revokeAdminAccess();
      if (result !== 'saved') return;
      returnFocus.current = true;
      setAction((current) => current === currentAction ? null : current);
      setNotice(message(saved));
      refresh();
    } finally {
      setWriting(false);
    }
  }

  function returnToManagement(createdEvent = false) {
    navigate('/events/manage', { replace: true, state: { filters: appliedFilters, created: createdEvent } satisfies CatalogNavigation });
  }

  async function createEvent(details: EventDetails & { availableSeats?: number }) {
    const result = await writeEvent(session, {
      path: '', method: 'POST', body: details, fallback: 'Unable to save the event.',
    });
    if (result === 'saved') returnToManagement(true);
    if (result === 'forbidden') revokeAdminAccess();
  }

  function saveEvent(editor: EventEditor, details: EventDetails & { availableSeats?: number }) {
    return applyEventWrite(editor, () => 'Event updated.', {
      path: `/${encodeURIComponent(editor.event.id)}`,
      method: 'PUT',
      body: details,
      fallback: 'Unable to save the event.',
    });
  }

  function changeInventory(editor: InventoryEditor, change: InventoryChange) {
    const path = `/${encodeURIComponent(editor.event.id)}`;
    if (change.mode === 'delete') {
      return applyEventWrite(editor, () => `Deleted ${editor.event.name}.`, { path, method: 'DELETE', fallback: 'Unable to delete the event.' });
    }
    return applyEventWrite(editor, (body) => {
      const seats = (body as { event?: { availableSeats?: unknown } } | undefined)?.event?.availableSeats;
      return `Seats added to ${editor.event.name}.${typeof seats === 'number' ? ` ${seats} seats now available.` : ''}`;
    }, {
      path: `${path}/add-seats`, method: 'POST', body: { seats: change.seats }, fallback: 'Unable to add seats.',
    });
  }

  const form = action ? (action.mode === 'edit' ? (
    <EventDetailsForm key={action.event.id} event={action.event}
      onSave={(details) => saveEvent(action, details)} onCancel={closeAction} />
  ) : (
    <EventInventoryForm key={`${action.mode}-${action.event.id}`} mode={action.mode} eventName={action.event.name} currentSeats={action.event.availableSeats}
      onConfirm={(change) => changeInventory(action, change)} onCancel={closeAction} />
  )) : creating ? (
    <EventDetailsForm key="create" onSave={createEvent} onCancel={() => returnToManagement()} />
  ) : null;

  return (
    <main className={catalogPage}>
      <div className={catalogHeading}>
        <h1 ref={heading} tabIndex={-1} className={catalogTitle}>{creating ? 'Add event' : 'Manage events'}</h1>
        {!creating && (
          <Link to="/events/new" state={{ filters: appliedFilters } satisfies CatalogNavigation}
            className={catalogPrimary}>Add event</Link>
        )}
      </div>
      {notice && <p role="status" className="mb-4 rounded-card border border-[#bbdcc6] bg-success-tint px-4 py-3 text-success">{notice}</p>}
      <section aria-label="Event workspace" data-form-open={Boolean(form)}
        className="group grid gap-6 data-[form-open=true]:lg:grid-cols-[minmax(0,1.4fr)_minmax(20rem,1fr)] data-[form-open=true]:lg:items-start">
        <div className="min-w-0 max-lg:group-data-[form-open=true]:hidden">
          {!creating && <CatalogFilters filters={filters} query={query} />}
          <CatalogResults catalog={catalog} filtered={Boolean(query?.size)} refresh={refresh}
            clearFilters={() => filters.clear()}>
            {catalog.status === 'ready' && <ManagementTable events={catalog.events} onAction={openAction} disabled={writing} />}
          </CatalogResults>
        </div>
        {form && <div className="min-w-0 lg:sticky lg:top-4 [&_form]:mb-0 lg:[&_fieldset]:grid-cols-[minmax(0,1fr)]">{form}</div>}
      </section>
    </main>
  );
}

function ManagementTable({ events, onAction, disabled }: {
  events: CatalogEvent[];
  onAction: (action: EventAction, opener: HTMLElement) => void;
  disabled: boolean;
}) {
  return (
    <table className={`${narrow.table} w-full table-fixed border-separate border-spacing-0 rounded-panel border border-line bg-white text-left text-[0.875rem] [overflow-wrap:anywhere]`}
      aria-label="Upcoming events" role="table">
      <thead role="rowgroup" className={narrow.head}>
        <tr role="row">
          <th scope="col" role="columnheader" className={`w-[11%] rounded-ss-[0.8125rem] ${headCell}`}>Code</th>
          <th scope="col" role="columnheader" className={`w-[28%] ${headCell}`}>Event name</th>
          <th scope="col" role="columnheader" className={`w-[13%] ${headCell}`}>Date and time</th>
          <th scope="col" role="columnheader" className={`w-[13%] ${headCell}`}>Price</th>
          <th scope="col" role="columnheader" className={`w-[12%] ${headCell}`}>Seats</th>
          <th scope="col" role="columnheader" className={`rounded-se-[0.8125rem] ${headCell}`}>Actions</th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="@max-[52rem]:block">
        {events.map((event, index) => (
          <tr key={event.id} role="row" className={narrow.row}>
            <td role="cell" className={cell(index)}><span className={fieldLabel} aria-hidden="true">Code</span>{event.eventCode}</td>
            <td role="cell" className={cell(index)}>
              <div>
                <h2 className="text-[1rem] font-[750]">{event.name}</h2>
                <p className="text-muted">{event.category}</p>
                <p>{event.venue}</p>
              </div>
            </td>
            <td role="cell" className={cell(index)}>
              <span className={fieldLabel} aria-hidden="true">Date and time</span>
              <time dateTime={event.startsAt}>{startFormat.format(new Date(event.startsAt))}</time>
            </td>
            <td role="cell" className={cell(index)}>
              <span className={fieldLabel} aria-hidden="true">Price</span>
              <span className="whitespace-nowrap">{formatBookingPrice(event.ticketPrice)}</span>
            </td>
            <td role="cell" className={cell(index)}>
              <span className={fieldLabel} aria-hidden="true">Seats</span>
              <span className={event.availableSeats === 0 ? 'text-danger' : undefined}>
                {event.availableSeats === 0 ? 'Sold out' : `${event.availableSeats} available`}
              </span>
            </td>
            <td role="cell" className={cell(index)}>
              <div className="flex flex-wrap gap-1.5 @max-[52rem]:mt-[0.4rem]">
                <button type="button" className={`${rowAction} text-violet`} aria-label={`Edit ${event.name}`}
                  disabled={disabled}
                  onClick={(click) => onAction({ mode: 'edit', event }, click.currentTarget)}>Edit</button>
                <button type="button" className={`${rowAction} text-violet`} aria-label={`Add seats to ${event.name}`}
                  disabled={disabled}
                  onClick={(click) => onAction({ mode: 'add-seats', event }, click.currentTarget)}>Add seats</button>
                <button type="button" className={`${rowAction} text-[#922346]`} aria-label={`Delete ${event.name}`}
                  disabled={disabled}
                  onClick={(click) => onAction({ mode: 'delete', event }, click.currentTarget)}>Delete</button>
              </div>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
