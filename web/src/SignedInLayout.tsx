import { Link, NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import { EventPermissionsProvider, useAccountProfile } from './pages/EventPermissions';
import type { EventSession } from './pages/eventWrite';

type Props = EventSession & { onSignOut: () => void };

export default function SignedInLayout({ onSignOut, ...session }: Props) {
  const { key } = useLocation();
  const catalog = useMatch('/events');
  const createEvent = useMatch('/events/new');
  // Both routes currently expose admin writes and need a fresh role check on entry.
  const scope = catalog || createEvent ? key : 'account';

  return (
    <EventPermissionsProvider {...session} scope={scope}>
      <SignedInShell onSignOut={onSignOut} showProfileFeedback={!createEvent} />
    </EventPermissionsProvider>
  );
}

function SignedInShell({ onSignOut, showProfileFeedback }: Pick<Props, 'onSignOut'> & { showProfileFeedback: boolean }) {
  const { profile, retry } = useAccountProfile();

  return (
    <div className="evently-shell">
      <a className="evently-skip-link" href="#evently-content">Skip to content</a>
      <header className="evently-sidebar">
        <Link className="evently-wordmark" to="/dashboard">
          <span className="evently-ticket-mark" aria-hidden="true" />
          Evently
        </Link>
        <nav aria-label="Main navigation" className="evently-navigation">
          <NavLink to="/dashboard">Dashboard</NavLink>
          <NavLink to="/events">Browse events</NavLink>
          <NavLink to="/bookings">My Bookings</NavLink>
        </nav>
        <div className="evently-account">
          {profile.status === 'ready' && (
            <div className="evently-account-info">
              <strong>{profile.user.name}</strong>
              <span className="evently-account-role">{profile.user.role}</span>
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
