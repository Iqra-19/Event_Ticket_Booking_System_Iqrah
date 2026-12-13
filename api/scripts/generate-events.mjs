// Creates demo events through the running API. Usage (from api/):
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node scripts/generate-events.mjs
// Optional: API_BASE_URL (default http://localhost:3000). Re-runnable: existing DEMO-* codes are skipped.
const baseUrl = (process.env.API_BASE_URL ?? 'http://localhost:3000').replace(/\/+$/, '');
const { ADMIN_EMAIL: email, ADMIN_PASSWORD: password } = process.env;
if (!email || !password) {
  console.error('Set ADMIN_EMAIL and ADMIN_PASSWORD in the environment.');
  process.exit(1);
}

const catalog = [
  ['Midnight Jazz Sessions', 'Blue Note Lounge, Mumbai', 'Music', '650.00', 120, 9, 20],
  ['Indie Rock Open Air', 'Sunburn Grounds, Pune', 'Music', '1800.00', 800, 21, 18],
  ['Classical Ragas Evening', 'Nehru Centre, Mumbai', 'Music', '400.00', 250, 14, 18],
  ['Stand-up Saturday', 'The Habitat, Mumbai', 'Comedy', '500.00', 150, 6, 21],
  ['Improv Night Live', 'Rangshala, Bengaluru', 'Comedy', '350.00', 90, 12, 19],
  ['Startup Founders Summit', 'Bangalore International Centre', 'Conference', '4999.00', 400, 35, 9],
  ['AI in Practice Workshop', 'Tech Park Auditorium, Hyderabad', 'Workshop', '2500.00', 60, 28, 10],
  ['Pottery for Beginners', 'Clay Studio, Delhi', 'Workshop', '1200.00', 20, 17, 11],
  ['City Marathon 10K', 'Marine Drive, Mumbai', 'Sports', '300.00', 2000, 45, 6],
  ['Premier Cricket Fan Night', 'Wankhede Fan Park, Mumbai', 'Sports', '999.99', 500, 30, 17],
  ['Street Food Festival', 'Lodhi Gardens, Delhi', 'Food', '0.00', 1000, 40, 12],
  ['Sold Out Theatre Premiere', 'Prithvi Theatre, Mumbai', 'Theatre', '850.00', 0, 25, 19],
];

async function api(path, init) {
  const response = await fetch(`${baseUrl}${path}`, init);
  const body = await response.json().catch(() => null);
  return { response, body };
}

const login = await api('/api/auth/login', {
  method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }),
});
if (!login.response.ok) {
  console.error(`Login failed (${login.response.status}).`);
  process.exit(1);
}
const { token, user } = login.body;
if (user.role !== 'admin') {
  console.error('That account is not an admin.');
  process.exit(1);
}

const dayMs = 86_400_000;
const today = new Date();
let created = 0, skipped = 0, failed = 0;
for (const [index, [name, venue, category, ticketPrice, availableSeats, daysAhead, hour]] of catalog.entries()) {
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) + daysAhead * dayMs
    + hour * 3_600_000);
  const eventCode = `DEMO-${String(index + 1).padStart(3, '0')}`;
  const { response, body } = await api('/api/events', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      eventCode, name, venue, category, ticketPrice, availableSeats,
      startsAt: start.toISOString().replace(/:\d{2}\.\d{3}Z$/, ':00Z'),
    }),
  });
  if (response.status === 201) { created++; console.log(`created ${eventCode} ${name}`); }
  else if (response.status === 409) { skipped++; console.log(`skipped ${eventCode} (exists)`); }
  else { failed++; console.error(`failed ${eventCode}: ${response.status} ${body?.error?.message ?? ''}`); }
}
console.log(`Done: ${created} created, ${skipped} skipped, ${failed} failed.`);
process.exitCode = failed ? 1 : 0;
