import { NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import EventlyWordmark from '../components/EventlyWordmark';
import type { CatalogNavigation } from '../lib/catalogNavigation';
import { EventPermissionsProvider, useAccountProfile, useCanManageEvents } from '../context/EventPermissions';
import type { EventSession } from '../lib/eventWrite';

type Props = EventSession & { onSignOut: () => void };

export default function SignedInLayout({ onSignOut, ...session }: Props) {
  const { state } = useLocation();
  const discovery = Boolean(useMatch('/events'));
  const manage = Boolean(useMatch('/events/manage'));
  const create = Boolean(useMatch('/events/new'));
  const scope = manage ? 'management' : create ? 'creation' : discovery ? 'discovery' : 'account';
  const { filters } = (state ?? {}) as CatalogNavigation;

  return (
    <EventPermissionsProvider {...session} scope={scope}>
      <SignedInShell onSignOut={onSignOut} showProfileFeedback={!manage && !create}
        creationFilters={manage ? filters : undefined} />
    </EventPermissionsProvider>
  );
}

function SignedInShell({ onSignOut, showProfileFeedback, creationFilters }: Pick<Props, 'onSignOut'> & {
  showProfileFeedback: boolean;
  creationFilters?: string | null;
}) {
  const { profile, retry, adminAccessRevoked } = useAccountProfile();
  const canManage = useCanManageEvents();

  return (
    <div className="evently-shell">
      <a className="evently-skip-link" href="#evently-content">Skip to content</a>
      <header className="evently-sidebar">
        <EventlyWordmark to="/dashboard" />
        <nav aria-label="Main navigation" className="evently-navigation">
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/events" end>Browse events</NavLink>
          <NavLink to="/bookings">My Bookings</NavLink>
          {canManage && (
            <>
              <NavLink to="/events/manage">Manage events</NavLink>
              <NavLink to="/events/new" state={{ filters: creationFilters } satisfies CatalogNavigation}>Add event</NavLink>
            </>
          )}
        </nav>
        <div className="evently-account">
          {profile.status === 'ready' && (
            <div className="evently-account-info">
              <strong>{profile.user.name}</strong>
              {!adminAccessRevoked && <span className="evently-account-role">{profile.user.role}</span>}
              <span className="evently-account-email">{profile.user.email}</span>
            </div>
          )}
          {showProfileFeedback && profile.status === 'loading' && <p role="status">Loading profile…</p>}
          {showProfileFeedback && profile.status === 'error' && (
            <div>
              <p role="alert">Unable to load your profile.</p>
              <button type="button" onClick={retry}>Retry profile</button>
            </div>
          )}
          <button type="button" onClick={onSignOut}>Sign out</button>
        </div>
      </header>
      <div className="evently-workspace" id="evently-content" tabIndex={-1}>
        <Outlet />
      </div>
    </div>
  );
}
