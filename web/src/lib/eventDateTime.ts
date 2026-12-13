export function localDateTime(instant: Date) {
  return new Date(instant.getTime() - instant.getTimezoneOffset() * 60_000).toISOString().slice(0, -1);
}

export function offsetTimestamp(instant: Date, precision: 'minute' | 'millisecond' = 'millisecond') {
  const offset = -instant.getTimezoneOffset();
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
  const local = localDateTime(instant);
  return `${precision === 'minute' ? local.slice(0, 16) : local}${offset < 0 ? '-' : '+'}${hours}:${minutes}`;
}
