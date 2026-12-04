// -----------------------------------------------------------------------------
// Integration configuration.
//
// Filled in by the user in Gladys, from the `config_schema` of
// `gladys-assistant-integration.json`. This module provides the defaults and
// normalizes the received object, so the rest of the code never deals with
// `undefined`, with numbers typed with a comma or with dates in two formats.
//
// Decimal values (peak power, contract rate) are `string` fields: the Gladys
// number input accepts integers only on the published cores, and "6,3 kWc"
// is what a French user types.
// -----------------------------------------------------------------------------

/** The languages every text carries, in this order. */
export const LANGUAGES = ['en', 'fr', 'de', 'es'];

export const COUNTRIES = ['fr', 'de', 'gb'];
export const SALE_TYPES = ['surplus', 'total'];

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest (test/manifest.test.js checks it).
export const DEFAULT_CONFIG = {
  country: 'fr',
  sale_type: 'surplus',
  peak_power: '',
  request_date: '',
  contract_start: '',
  custom_rate: '',
  // Language of the feature names and of the texts the container writes
  // (a device integration is not told the user's language).
  language: 'fr',
};

/**
 * A decimal number typed by a user: "6,3", "6.3", " 6 kWc " all give 6.3.
 * Returns null when the text holds no number, or a negative one.
 * @param {unknown} value
 */
export function parseDecimal(value) {
  if (typeof value === 'number') {
    return Number.isFinite(value) && value >= 0 ? value : null;
  }
  if (typeof value !== 'string') {
    return null;
  }
  const match = value.trim().match(/^(\d+(?:[.,]\d+)?)(?:\s*[a-zA-Zµ€£/]*)?$/);
  if (!match) {
    return null;
  }
  const number = Number(match[1].replace(',', '.'));
  return Number.isFinite(number) ? number : null;
}

/**
 * A calendar date typed by a user, as "YYYY-MM-DD": accepts 2024-05-15,
 * 15/05/2024, 15.05.2024 and 15-05-2024. Returns null for anything else,
 * including a date that does not exist (31/02/2024).
 * @param {unknown} value
 */
export function parseDate(value) {
  if (typeof value !== 'string') {
    return null;
  }
  const text = value.trim();
  let year;
  let month;
  let day;
  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (match) {
    [, year, month, day] = match;
  } else {
    match = text.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (!match) {
      return null;
    }
    [, day, month, year] = match;
  }
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (
    date.getUTCFullYear() !== Number(year) ||
    date.getUTCMonth() !== Number(month) - 1 ||
    date.getUTCDate() !== Number(day)
  ) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

/**
 * Merge the user config with the defaults, and parse what is typed.
 * @param {Record<string, unknown>} [raw] config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const pick = (key, list) => (list.includes(raw[key]) ? raw[key] : DEFAULT_CONFIG[key]);
  const text = (key) => (typeof raw[key] === 'string' ? raw[key].trim() : '');
  return {
    country: pick('country', COUNTRIES),
    sale_type: pick('sale_type', SALE_TYPES),
    language: pick('language', LANGUAGES),
    // Parsed values, null when empty or unreadable; the raw text is kept to
    // tell "empty" from "unreadable" in the messages.
    peak_power: parseDecimal(raw.peak_power),
    request_date: parseDate(raw.request_date),
    contract_start: parseDate(raw.contract_start),
    custom_rate: parseDecimal(raw.custom_rate),
    raw: {
      peak_power: text('peak_power'),
      request_date: text('request_date'),
      contract_start: text('contract_start'),
      custom_rate: text('custom_rate'),
    },
  };
}
