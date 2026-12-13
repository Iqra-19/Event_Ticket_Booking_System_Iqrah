// Frame for every signed-in screen: sidebar navigation, account block with sign-out, and the profile provider.

import { NavLink, Outlet, useLocation, useMatch } from 'react-router-dom';
import EventlyWordmark from '../components/EventlyWordmark';
import type { CatalogNavigation } from '../lib/catalogNavigation';
import { EventPermissionsProvider, useAccountProfile, useCanManageEvents } from '../context/EventPermissions';
import type { EventSession } from '../lib/eventWrite';

type Props = EventSession & { onSignOut: () => void };

// Navigation links stack in a three-column strip on narrow screens and become a left-aligned list from md up.
const navLink =
  'flex min-h-11 items-center justify-center rounded-control px-0.5 py-[0.4rem] text-center text-[0.825rem] font-semibold leading-[1.3] text-inherit not-aria-[current=page]:hover:bg-[#41345f] aria-[current=page]:bg-violet md:justify-start md:px-[0.65rem] md:text-left md:text-[0.875rem]';
const accountButton =
  'flex min-h-11 items-center rounded-control px-[0.65rem] py-[0.4rem] text-[0.875rem] font-semibold leading-[1.3] text-inherit hover:bg-[#41345f]';

/**
 * The route decides the permission scope, so entering management or creation checks the admin role again.
 * Admin links appear only for a verified admin.
 */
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
    <div className="min-h-screen bg-lavender text-ink md:grid md:grid-cols-[13rem_minmax(0,1fr)]">
      <a className="fixed left-2 top-2 z-[2] -translate-y-[150%] rounded-control bg-white px-4 py-[0.65rem] text-ink focus:translate-y-0" href="#main-content">Skip to content</a>
      <header className="flex flex-col gap-3 bg-plum p-4 text-white md:sticky md:top-0 md:min-h-screen md:gap-6 md:self-start [&_:focus-visible]:outline-[#e7daff]">
        <EventlyWordmark to="/dashboard" />
        <nav aria-label="Main navigation" className="grid grid-cols-3 gap-1 md:grid-cols-1">
          <NavLink className={navLink} to="/dashboard">Dashboard</NavLink>
          <NavLink className={navLink} to="/events" end>Browse events</NavLink>
          <NavLink className={navLink} to="/bookings">My Bookings</NavLink>
          {canManage && (
            <>
              <NavLink className={navLink} to="/events/manage">Manage events</NavLink>
              <NavLink className={navLink} to="/events/new" state={{ filters: creationFilters } satisfies CatalogNavigation}>Add event</NavLink>
            </>
          )}
        </nav>
        <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1 border-t border-[#5e5077] pt-[0.65rem] text-[0.875rem] md:mt-auto md:grid md:justify-stretch">
          {profile.status === 'ready' && (
            <div className="grid min-w-0 flex-1 [overflow-wrap:anywhere]">
              <strong>{profile.user.name}</strong>
              {!adminAccessRevoked && <span className="text-[0.8125rem] capitalize text-[#e0d4f4]">{profile.user.role}</span>}
              <span className="text-[0.8125rem] text-[#e0d4f4]">{profile.user.email}</span>
            </div>
          )}
          {showProfileFeedback && profile.status === 'loading' && <p role="status">Loading profile…</p>}
          {showProfileFeedback && profile.status === 'error' && (
            <div>
              <p role="alert">Unable to load your profile.</p>
              <button type="button" className={accountButton} onClick={retry}>Retry profile</button>
            </div>
          )}
          <button type="button" className={accountButton} onClick={onSignOut}>Sign out</button>
        </div>
      </header>
      <div className="min-w-0" id="main-content" tabIndex={-1}>
        <Outlet />
      </div>
    </div>
  );
}
