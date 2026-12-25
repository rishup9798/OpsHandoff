/** Calendar-day helpers for a viewer's time zone. */
const DAY = 24 * 60 * 60 * 1000;

export function dayFormatter(timeZone) {
  const format = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
  return (date) => format.format(date);
}

/** The last `days` calendar dates as YYYY-MM-DD, oldest first, ending today. */
export function dayKeys(days, timeZone, now = new Date()) {
  const today = Date.parse(`${dayFormatter(timeZone)(now)}T12:00:00Z`);
  return Array.from({ length: days }, (_, i) => new Date(today - (days - 1 - i) * DAY).toISOString().slice(0, 10));
}

/** The instant at which the calendar date `key` begins in the time zone. */
export function startOfDay(key, timeZone) {
  const dayOf = dayFormatter(timeZone);
  // Time-zone offsets lie within -12h..+14h, so search that window minute by minute.
  let low = Date.parse(`${key}T00:00:00Z`) - 15 * 60 * 60 * 1000;
  let high = low + 30 * 60 * 60 * 1000;
  while (high - low > 60 * 1000) {
    const middle = low + Math.floor((high - low) / 120000) * 60000;
    if (dayOf(middle) < key) low = middle;
    else high = middle;
  }
  return new Date(high);
}
