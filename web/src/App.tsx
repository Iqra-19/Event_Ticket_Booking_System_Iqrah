import { useEffect, useState } from 'react';

export default function App() {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const baseUrl = import.meta.env.VITE_API_BASE_URL;
    if (!baseUrl) return;

    fetch(`${baseUrl.replace(/\/+$/, '')}/api/health`, { method: 'GET' })
      .then(async (response) => {
        if (!response.ok) return;

        const health = await response.json();
        if (health?.status === 'ok') {
          setConnected(true);
        }
      })
      .catch(() => {
        // Leave the success message hidden if the health check fails.
      });
  }, []);

  return (
    <main>
      <h1>Event Ticket Booking</h1>
      {connected && <p>API connected</p>}
    </main>
  );
}
