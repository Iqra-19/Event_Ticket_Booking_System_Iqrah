import { useEffect, useState } from 'react';

export default function App() {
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
    </main>
  );
}
