import { useEffect, useState } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import Registration from './Registration';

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
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<Home />} />
      <Route path="/register" element={<Registration />} />
      <Route path="/login" element={<main><h1>Sign in</h1></main>} />
      <Route path="/dashboard" element={<Navigate to="/login" replace />} />
    </Routes>
  );
}
