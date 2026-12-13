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
    <main className="evently-auth">
      <div className="evently-auth-panel">
        <EventlyWordmark to="/" />
        <h1>{title}</h1>
        {children}
        <p className="evently-auth-switch">{switchPrompt} <Link to={switchTo}>{switchLabel}</Link></p>
      </div>
    </main>
  );
}
