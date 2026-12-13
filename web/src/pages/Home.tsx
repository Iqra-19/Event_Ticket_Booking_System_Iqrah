// Public landing page: introduces Evently, offers the two account actions and explains what each role can do.
// When an API address is configured it also checks the health endpoint and reports whether the API is reachable.

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import EventlyWordmark from '../components/EventlyWordmark';
import TicketMark from '../components/TicketMark';
import { panel } from '../lib/catalogClasses';

// What the application offers, in the order a visitor would use it. The copy describes behavior that exists.
const capabilities = [
  {
    id: 'landing-find',
    title: 'Find the right event',
    text: 'Browse upcoming events soonest first, then filter by name, venue, category, dates and price.',
  },
  {
    id: 'landing-book',
    title: 'Book with live availability',
    text: 'Choose how many tickets you need, see the exact total, and cancel before the event starts.',
  },
  {
    id: 'landing-manage',
    title: 'Run events as an admin',
    text: 'Create and edit events, add seats and keep inventory accurate. Admin accounts only.',
  },
];

// Shared shape of the two hero links. Their colors differ: white fill for the primary action, outline for the other.
const heroLink =
  'inline-flex min-h-11 items-center rounded-control px-5 py-[0.65rem] text-[1rem] font-bold';

export default function Home() {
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
    <div className="min-h-screen bg-lavender text-ink">
      {/* The header and hero sit on the dark sidebar color, so focus rings inside them use the sidebar's light color. */}
      <header className="bg-plum px-4 pt-3 text-white md:px-8 [&_:focus-visible]:outline-[#e7daff]">
        <div className="mx-auto max-w-[72rem]">
          <EventlyWordmark to="/" className="py-2 text-inherit" />
        </div>
      </header>

      <main>
        <div className="bg-plum px-4 pb-14 pt-10 text-white md:px-8 md:pb-20 md:pt-16 [&_:focus-visible]:outline-[#e7daff]">
          <div className="mx-auto max-w-[72rem]">
            <h1 className="max-w-[40rem] text-[2.25rem] font-[750] leading-[1.1] tracking-tight md:text-[3.25rem]">
              Event Ticket Booking
            </h1>
            <p className="mt-4 max-w-[36rem] text-[1.125rem] text-[#e0d4f4]">
              Find events, book your seats and manage every reservation in one place.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/register" className={`${heroLink} bg-white text-plum hover:bg-lavender`}>
                Create an account
              </Link>
              <Link to="/login" className={`${heroLink} border border-[#e0d4f4] text-white hover:bg-[#41345f]`}>
                Sign in
              </Link>
            </div>
            {/* The area exists from the first render, so assistive technology hears a status added to it. The height is reserved so
                the status appearing after the health check does not move the page. */}
            <div aria-live="polite" className="mt-6 min-h-8">
              {connectionStatus === 'connected' && (
                <p role="status" className="inline-flex items-center gap-2 rounded-full bg-[#41345f] px-3 py-1 text-[0.8125rem]">
                  <span aria-hidden="true" className="size-2 rounded-full bg-[#7ddf9a]" />
                  API connected
                </p>
              )}
              {connectionStatus === 'failed' && (
                <p role="alert" className="inline-flex rounded-full bg-danger-tint px-3 py-1 text-[0.8125rem] text-danger">
                  Unable to connect to the API
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="mx-auto grid max-w-[72rem] gap-4 px-4 py-10 md:grid-cols-3 md:px-8 md:py-14">
          {capabilities.map(({ id, title, text }) => (
            <section key={id} aria-labelledby={id} className={`${panel} p-5`}>
              <div aria-hidden="true" className="grid size-11 place-items-center rounded-[0.625rem] bg-tint">
                <TicketMark />
              </div>
              <h2 id={id} className="mt-4 text-[1.25rem] font-[750]">{title}</h2>
              <p className="mt-2 text-[0.9375rem] text-muted">{text}</p>
            </section>
          ))}
        </div>
      </main>

      <footer className="border-t border-line px-4 py-6 text-center text-[0.875rem] text-muted">
        Evently · Event Ticket Booking System
      </footer>
    </div>
  );
}
