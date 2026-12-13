// Application shell: public routes (home, register, sign in) and the signed-in routes behind a session guard.
// The access token lives in sessionStorage, so a session belongs to one browser tab and ends when it closes.

import { useCallback, useRef, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import SignedInLayout from './layouts/SignedInLayout';
import Registration from './pages/Registration';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Events from './pages/Events';
import Home from './pages/Home';
import EventCreatePage from './pages/EventCreatePage';
import ManageEvents from './pages/ManageEvents';
import MyBookings from './pages/MyBookings';

// sessionStorage (not localStorage) keeps the token per tab and out of long-lived browser storage.
const sessionKey = 'event-ticket-booking.access-token';

// Storage can throw (private mode, blocked cookies), so a failed read simply means "signed out".
function readSessionToken() {
  try {
    return window.sessionStorage.getItem(sessionKey);
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState(readSessionToken);
  // Mirrors the current token synchronously, so a late response can be compared with the session that is active now.
  const activeToken = useRef(token);
  const updateSession = useCallback((nextToken: string | null) => {
    activeToken.current = nextToken;
    setToken(nextToken);
    try {
      if (nextToken === null) window.sessionStorage.removeItem(sessionKey);
      else window.sessionStorage.setItem(sessionKey, nextToken);
    } catch {
      // Keep the current page session usable if browser storage is unavailable.
    }
  }, []);
  // A 401 only ends the session if it was received for the token still in use. A slow response for an earlier
  // sign-in must not sign out the newer session.
  const clearUnauthorizedSession = useCallback((rejectedToken: string) => {
    if (activeToken.current === rejectedToken) updateSession(null);
  }, [updateSession]);

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      {/* Unknown addresses fall back to the landing page, as they always have. */}
      <Route path="*" element={<Home />} />
      <Route path="/register" element={<Registration />} />
      <Route path="/login" element={<Login onSignIn={updateSession} />} />
      <Route element={token
        // Keying by token remounts everything per session, discarding the previous user's cached data and requests.
        ? <SignedInLayout key={token} token={token} onSignOut={() => updateSession(null)} onUnauthorized={clearUnauthorizedSession} />
        : <Navigate to="/login" replace />}
      >
        <Route path="/dashboard" element={token && <Dashboard token={token} onUnauthorized={clearUnauthorizedSession} />} />
        <Route path="/events" element={token && <Events token={token} onUnauthorized={clearUnauthorizedSession} />} />
        <Route path="/events/manage" element={token && <ManageEvents token={token} onUnauthorized={clearUnauthorizedSession} />} />
        <Route path="/events/new" element={token && <EventCreatePage token={token} onUnauthorized={clearUnauthorizedSession} />} />
        <Route path="/bookings" element={token && <MyBookings token={token} onUnauthorized={clearUnauthorizedSession} />} />
      </Route>
    </Routes>
  );
}
