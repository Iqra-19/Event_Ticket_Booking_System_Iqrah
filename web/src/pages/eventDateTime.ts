export function localDateTime(instant: Date) {
  return new Date(instant.getTime() - instant.getTimezoneOffset() * 60_000).toISOString().slice(0, -1);
}

export function offsetTimestamp(instant: Date) {
  const offset = -instant.getTimezoneOffset();
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
  return `${localDateTime(instant)}${offset < 0 ? '-' : '+'}${hours}:${minutes}`;
}
