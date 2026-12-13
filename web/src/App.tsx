import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import SignedInLayout from './layouts/SignedInLayout';
import Registration from './pages/Registration';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Events from './pages/Events';
import EventCreatePage from './pages/EventCreatePage';
import ManageEvents from './pages/ManageEvents';
import MyBookings from './pages/MyBookings';

function Home() {
  const [connectionStatus, setConnectionStatus] = useState<'pending' | 'connected' | 'failed'>('pending');

  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    if (!baseUrl) return;

    fetch(`${baseUrl.replace(/\/+$/, '')}/api/health`, { method: 'GET' })
      .then(async (response) => {
        if (!response.ok) {
          setConnectionStatus('failed');
          return;
        }

        const health = await response.json();
        if (health?.status === 'ok') {
          setConnectionStatus('connected');
        }
      })
      .catch(() => {
        setConnectionStatus('failed');
      });
  }, []);

  return (
    <main>
      <h1>Event Ticket Booking</h1>
      {connectionStatus === 'connected' && <p>API connected</p>}
      {connectionStatus === 'failed' && <p role="alert">Unable to connect to the API</p>}
      <Link className="underline" to="/register">Create an account</Link>
      <Link className="ml-4 underline" to="/login">Sign in</Link>
    </main>
  );
}

const sessionKey = 'event-ticket-booking.access-token';

function readSessionToken() {
  try {
    return window.sessionStorage.getItem(sessionKey);
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState(readSessionToken);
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
  const clearUnauthorizedSession = useCallback((rejectedToken: string) => {
    if (activeToken.current === rejectedToken) updateSession(null);
  }, [updateSession]);

  return (
    <Routes>
      <Route path="*" element={<Home />} />
      <Route path="/register" element={<Registration />} />
      <Route path="/login" element={<Login onSignIn={updateSession} />} />
      <Route element={token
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
