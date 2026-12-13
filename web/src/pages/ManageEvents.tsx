import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { formatBookingPrice } from '../lib/bookingPrice';
import CatalogFilters, { useCatalogFilters } from '../components/CatalogFilters';
import CatalogResults from '../components/CatalogResults';
import EventAdminGate from '../components/EventAdminGate';
import type { CatalogNavigation } from '../lib/catalogNavigation';
import EventDetailsForm, { type EventDetails } from '../components/EventDetailsForm';
import EventInventoryForm, { type InventoryChange } from '../components/EventInventoryForm';
import { useAccountProfile } from '../context/EventPermissions';
import { type EventSession, writeEvent } from '../lib/eventWrite';
import { type CatalogEvent, useCatalog } from '../hooks/useCatalog';

const startFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

type EventEditor = { mode: 'edit'; event: CatalogEvent };
type InventoryEditor = { mode: InventoryChange['mode']; event: CatalogEvent };
type EventAction = EventEditor | InventoryEditor;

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
  const [writing, setWriting] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  const returnFocus = useRef(false);

  useEffect(() => {
    if (created) heading.current?.focus();
  }, [created]);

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
    <main className="evently-catalog">
      <div className="evently-catalog-heading">
        <h1 ref={heading} tabIndex={-1}>{creating ? 'Add event' : 'Manage events'}</h1>
        {!creating && (
          <Link to="/events/new" state={{ filters: appliedFilters } satisfies CatalogNavigation}
            className="evently-catalog-primary">Add event</Link>
        )}
      </div>
      {notice && <p role="status" className="evently-management-notice">{notice}</p>}
      <section aria-label="Event workspace" className="evently-management-workspace" data-form-open={Boolean(form)}>
        <div className="evently-management-context">
          {!creating && <CatalogFilters filters={filters} query={query} />}
          <CatalogResults catalog={catalog} filtered={Boolean(query?.size)} refresh={refresh}
            clearFilters={() => filters.clear()}>
            {catalog.status === 'ready' && <ManagementTable events={catalog.events} onAction={openAction} disabled={writing} />}
          </CatalogResults>
        </div>
        {form && <div className="evently-management-form">{form}</div>}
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
    <table className="evently-management-table" aria-label="Upcoming events" role="table">
      <thead role="rowgroup">
        <tr role="row">
          <th scope="col" role="columnheader">Code</th>
          <th scope="col" role="columnheader">Event name</th>
          <th scope="col" role="columnheader">Date and time</th>
          <th scope="col" role="columnheader">Price</th>
          <th scope="col" role="columnheader">Seats</th>
          <th scope="col" role="columnheader">Actions</th>
        </tr>
      </thead>
      <tbody role="rowgroup">
        {events.map((event) => (
          <tr key={event.id} role="row">
            <td role="cell"><span className="evently-management-label" aria-hidden="true">Code</span>{event.eventCode}</td>
            <td role="cell">
              <div>
                <h2>{event.name}</h2>
                <p className="evently-management-category">{event.category}</p>
                <p>{event.venue}</p>
              </div>
            </td>
            <td role="cell">
              <span className="evently-management-label" aria-hidden="true">Date and time</span>
              <time dateTime={event.startsAt}>{startFormat.format(new Date(event.startsAt))}</time>
            </td>
            <td role="cell">
              <span className="evently-management-label" aria-hidden="true">Price</span>
              <span className="evently-management-price">{formatBookingPrice(event.ticketPrice)}</span>
            </td>
            <td role="cell">
              <span className="evently-management-label" aria-hidden="true">Seats</span>
              <span className={event.availableSeats === 0 ? 'evently-sold-out' : undefined}>
                {event.availableSeats === 0 ? 'Sold out' : `${event.availableSeats} available`}
              </span>
            </td>
            <td role="cell">
              <div className="evently-management-actions">
                <button type="button" aria-label={`Edit ${event.name}`}
                  disabled={disabled}
                  onClick={(click) => onAction({ mode: 'edit', event }, click.currentTarget)}>Edit</button>
                <button type="button" aria-label={`Add seats to ${event.name}`}
                  disabled={disabled}
                  onClick={(click) => onAction({ mode: 'add-seats', event }, click.currentTarget)}>Add seats</button>
                <button type="button" aria-label={`Delete ${event.name}`}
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
