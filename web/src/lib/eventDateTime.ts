// Date helpers that convert between local wall-clock time, form inputs and the API's offset timestamps.

/** Formats a date as local wall-clock time (YYYY-MM-DDTHH:mm:ss.sss), the value format of datetime-local inputs. */
export function localDateTime(instant: Date) {
  return new Date(instant.getTime() - instant.getTimezoneOffset() * 60_000).toISOString().slice(0, -1);
}

/**
 * Formats a date as local time with an explicit UTC offset, such as 2030-06-21T19:30+05:30, which is what the API
 * requires. Minute precision is used for new events and millisecond precision keeps edited timestamps unchanged.
 */
export function offsetTimestamp(instant: Date, precision: 'minute' | 'millisecond' = 'millisecond') {
  const offset = -instant.getTimezoneOffset();
  const hours = String(Math.floor(Math.abs(offset) / 60)).padStart(2, '0');
  const minutes = String(Math.abs(offset) % 60).padStart(2, '0');
  const local = localDateTime(instant);
  return `${precision === 'minute' ? local.slice(0, 16) : local}${offset < 0 ? '-' : '+'}${hours}:${minutes}`;
}
