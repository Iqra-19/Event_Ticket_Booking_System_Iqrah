CREATE TABLE bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  event_id uuid NOT NULL REFERENCES events(id) ON DELETE RESTRICT,
  tickets integer NOT NULL
    CONSTRAINT bookings_tickets_check CHECK (tickets > 0),
  unit_price_paise integer NOT NULL
    CONSTRAINT bookings_unit_price_paise_check CHECK (unit_price_paise >= 0),
  total_price_paise bigint NOT NULL
    CONSTRAINT bookings_total_price_paise_check CHECK (total_price_paise >= 0),
  booked_at timestamptz(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  status text NOT NULL DEFAULT 'confirmed'
    CONSTRAINT bookings_status_check CHECK (status IN ('confirmed', 'cancelled'))
);

CREATE INDEX bookings_user_booked_at_idx ON bookings (user_id, booked_at DESC, id);
CREATE INDEX bookings_event_id_idx ON bookings (event_id);
