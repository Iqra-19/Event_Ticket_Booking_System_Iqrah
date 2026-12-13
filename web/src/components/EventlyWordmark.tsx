// The Evently wordmark: ticket glyph plus name, linking to the given route.

import { Link } from 'react-router-dom';
import TicketMark from './TicketMark';

export default function EventlyWordmark({ to, className = '' }: { to: string; className?: string }) {
  return (
    <Link
      className={`inline-flex items-center gap-[0.65rem] self-start text-[1.35rem] font-[750] tracking-tight text-inherit ${className}`}
      to={to}
    >
      <TicketMark />
      Evently
    </Link>
  );
}
