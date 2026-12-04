// -----------------------------------------------------------------------------
// Local calendar of the Gladys instance. The supervisor injects TZ (the time
// zone of Gladys) into the container; the tests pass their own zone so they
// never depend on the machine running them.
// -----------------------------------------------------------------------------

const formatters = new Map();

function formatter(timeZone) {
  const key = timeZone ?? '';
  if (!formatters.has(key)) {
    formatters.set(
      key,
      new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }),
    );
  }
  return formatters.get(key);
}

/**
 * The local date of an instant, "YYYY-MM-DD".
 * @param {number} ms
 * @param {string} [timeZone] IANA zone, the process zone by default
 */
export function localDate(ms, timeZone) {
  const parts = Object.fromEntries(
    formatter(timeZone)
      .formatToParts(new Date(ms))
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}`;
}

/** "YYYY-MM-DD" → the day before. */
export function previousDay(date) {
  const day = new Date(`${date}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}
