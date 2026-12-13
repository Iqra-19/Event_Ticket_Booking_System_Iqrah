import { Link } from 'react-router-dom';

export default function EventlyWordmark({ to }: { to: string }) {
  return (
    <Link className="evently-wordmark" to={to}>
      <span className="evently-ticket-mark" aria-hidden="true" />
      Evently
    </Link>
  );
}
