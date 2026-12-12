import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Registration from './Registration';
import Login from './Login';
import Dashboard from './Dashboard';
import Events from './pages/Events';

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

export default function App() {
  const [token, setToken] = useState<string | null>(null);
  const clearUnauthorizedSession = useCallback((rejectedToken: string) => {
    setToken((currentToken) => currentToken === rejectedToken ? null : currentToken);
  }, []);

  return (
    <Routes>
      <Route path="*" element={<Home />} />
      <Route path="/register" element={<Registration />} />
      <Route path="/login" element={<Login onSignIn={setToken} />} />
      <Route path="/dashboard" element={token
        ? <Dashboard token={token} onSignOut={() => setToken(null)} onUnauthorized={clearUnauthorizedSession} />
        : <Navigate to="/login" replace />} />
      <Route path="/events" element={token
        ? <Events key={token} token={token} onUnauthorized={clearUnauthorizedSession} />
        : <Navigate to="/login" replace />} />
    </Routes>
  );
}
