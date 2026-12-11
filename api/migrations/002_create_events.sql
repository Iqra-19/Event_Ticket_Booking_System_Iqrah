CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_code text NOT NULL,
  name text NOT NULL,
  venue text NOT NULL,
  category text NOT NULL,
  starts_at timestamptz(3) NOT NULL,
  ticket_price_paise integer NOT NULL
    CONSTRAINT events_ticket_price_paise_check CHECK (ticket_price_paise >= 0),
  available_seats integer NOT NULL
    CONSTRAINT events_available_seats_check CHECK (available_seats >= 0)
);

CREATE UNIQUE INDEX events_event_code_key ON events (lower(event_code));
CREATE INDEX events_starts_at_idx ON events (starts_at);
