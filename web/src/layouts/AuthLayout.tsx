// Shared page frame for sign-in and registration: wordmark, title, the form, and a link to the other screen.

import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import EventlyWordmark from '../components/EventlyWordmark';

export default function AuthLayout({ title, switchPrompt, switchTo, switchLabel, children }: {
  title: string;
  switchPrompt: string;
  switchTo: string;
  switchLabel: string;
  children: ReactNode;
}) {
  return (
    <main className="grid min-h-screen place-items-center bg-lavender px-4 py-6 text-ink">
      <div className="w-[min(100%,27rem)] rounded-2xl border border-line bg-white p-[clamp(1.25rem,5vw,2rem)]">
        <EventlyWordmark to="/" className="text-violet" />
        <h1 className="mb-5 mt-6 text-[1.75rem] font-[750] leading-[1.2] tracking-tight">{title}</h1>
        {children}
        <p className="mt-6 border-t border-line pt-5 text-[0.875rem] text-muted">
          {switchPrompt}{' '}
          <Link to={switchTo} className="font-bold text-violet underline underline-offset-[0.2em]">{switchLabel}</Link>
        </p>
      </div>
    </main>
  );
}
