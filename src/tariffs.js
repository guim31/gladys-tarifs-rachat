// -----------------------------------------------------------------------------
// The feed-in tariff tables, embedded and dated, and the rules that pick the
// rate of one installation.
//
// France — "obligation d'achat" (EDF OA or an approved buyer), arrêté du
// 6 octobre 2021 "S21", modified up to the arrêté du 1er juin 2026. The rate
// is fixed for 20 years by the date of the complete grid-connection request
// ("demande complète de raccordement") and the total power P+Q (≤ 3, ≤ 9,
// ≤ 36, ≤ 100 kWc: the whole installation takes the rate of its band).
// Source of every value, cross-checked by test/tariffs.test.js against the
// official file kept in test/fixtures/official/cre-s21-t19.json:
//   CRE open data, "Arrêtés tarifaires photovoltaïques en métropole",
//   https://www.cre.fr/documents/open-data/arretes-tarifaires-photovoltaiques-en-metropole.html
//   (Tarifs_metropole.zip, "Tarifs Métropole S21 - T19.xlsx", updated 08/06/2026).
// The CRE publishes each quarter until the arrêté du 1er juin 2026, which
// replaces the quarterly grid by a single rate of 1.1 c€/kWh for the requests
// from 5 June 2026, raised by 2 % every contract year. A new CRE publication
// means a new release of this integration.
//
// Germany — EEG 2023, fixed feed-in tariff ("feste Einspeisevergütung") for
// rooftop systems up to 100 kW, fixed by the commissioning date for 20 years;
// a system is paid band by band ("anteilig", § 23c EEG): the first 10 kW at
// the "bis 10 kW" rate, the next 30 at the "bis 40 kW" one, the rest at the
// "bis 100 kW" one. Source, cross-checked against
// test/fixtures/official/bnetza-eeg-solar-2026-08.json:
//   Bundesnetzagentur, EEG-Förderung und -Fördersätze,
//   https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/ErneuerbareEnergien/EEG_Foerderung/start.html
//
// United Kingdom — Smart Export Guarantee: every supplier sets its own export
// rate, so the user types the one of their contract.
// -----------------------------------------------------------------------------

export const SOURCES = {
  fr: 'https://www.cre.fr/documents/open-data/arretes-tarifaires-photovoltaiques-en-metropole.html',
  de: 'https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/ErneuerbareEnergien/EEG_Foerderung/start.html',
  gb: 'https://www.ofgem.gov.uk/environmental-and-social-schemes/smart-export-guarantee-seg',
};

/** Date of the latest official publication embedded here, per country. */
export const TABLES_AS_OF = { fr: '2026-06-08', de: '2026-08-01' };

// France, c€/kWh excluding VAT, by start date of the request period.
// total: [≤ 3, ≤ 9, ≤ 36, ≤ 100 kWc] ("Ta" then "Tb"), null = not eligible;
// surplus: [≤ 9, ≤ 100 kWc].
// The requests of 1 May to 30 July 2022 may have opted for the "case B" rates
// of the arrêté du 28 juillet 2022 (FR_CASE_B_2022): the table keeps the
// initial "case A"; those producers type their rate in the contract rate field.
export const FR_S21 = [
  { from: '2021-10-09', total: [17.89, 15.21, 10.89, 9.47], surplus: [10.0, 6.0] },
  { from: '2022-02-01', total: [17.89, 15.21, 10.89, 9.47], surplus: [10.0, 6.0] },
  { from: '2022-05-01', total: [18.14, 15.42, 11.15, 9.69], surplus: [10.0, 6.0] },
  { from: '2022-08-01', total: [20.22, 17.18, 12.31, 10.7], surplus: [10.0, 6.0] },
  { from: '2022-11-01', total: [22.42, 19.06, 13.65, 11.87], surplus: [12.53, 7.52] },
  { from: '2023-02-01', total: [23.49, 19.96, 14.3, 12.43], surplus: [13.13, 7.88] },
  { from: '2023-05-01', total: [23.95, 20.35, 14.58, 12.68], surplus: [13.39, 8.03] },
  { from: '2023-08-01', total: [20.77, 17.65, 14.41, 12.53], surplus: [13.39, 8.03] },
  { from: '2023-11-01', total: [17.35, 14.74, 13.82, 12.02], surplus: [13.0, 7.8] },
  { from: '2024-02-01', total: [16.57, 14.09, 13.63, 11.85], surplus: [12.97, 7.78] },
  { from: '2024-05-01', total: [14.3, 12.15, 13.55, 11.78], surplus: [13.01, 7.81] },
  { from: '2024-08-01', total: [12.05, 10.24, 13.18, 11.46], surplus: [12.76, 7.65] },
  { from: '2024-11-01', total: [10.31, 8.76, 13.02, 11.32], surplus: [12.69, 7.61] },
  { from: '2025-02-01', total: [9.87, 8.39, 12.95, 11.26], surplus: [12.69, 7.61] },
  { from: '2025-03-28', total: [null, null, 12.95, 11.26], surplus: [4.0, 7.61] },
  { from: '2025-04-01', total: [null, null, 12.95, 11.26], surplus: [4.0, 7.61] },
  { from: '2025-07-01', total: [null, null, 12.43, 10.81], surplus: [4.0, 7.31] },
  { from: '2025-10-01', total: [null, null, 10.49, 9.12], surplus: [4.0, 6.17] },
  { from: '2026-01-01', total: [null, null, 9.11, 7.92], surplus: [4.0, 5.36] },
  { from: '2026-04-01', total: [null, null, 8.05, 7.0], surplus: [4.0, 4.73] },
];
export const FR_S21_START = '2021-10-09';
export const FR_CASE_B_2022 = { from: '2022-05-01', to: '2022-07-30' };

// Arrêté du 1er juin 2026: one rate for every band and both sale types (total
// sale up to 9 kWc stays excluded), +2 % each contract year, no cap.
export const FR_2026 = { from: '2026-06-05', rate: 1.1, yearly_rise: 0.02 };

// S21 cap: each contract year, the kWh beyond 1,600 hours at the peak power
// are paid a flat rate, not indexed: 5 c€/kWh in the initial arrêté, 4 c€/kWh
// for the requests from 28 March 2025 (arrêté du 26 mars 2025).
export const FR_CAP_HOURS = 1600;
export const FR_CAP_RATES = [
  { from: FR_S21_START, rate: 5 },
  { from: '2025-03-28', rate: 4 },
];

const FR_TOTAL_BANDS = [3, 9, 36, 100];
const FR_SURPLUS_BANDS = [9, 100];

// Germany, ct/kWh, by start of the commissioning period ("Inbetriebnahme"),
// rounded like the Bundesnetzagentur publishes them. Bands [10, 40, 100] kW.
export const DE_EEG = [
  { from: '2023-01-01', partial: [8.2, 7.1, 5.8], full: [13.0, 10.9, 10.9] },
  { from: '2024-02-01', partial: [8.11, 7.03, 5.74], full: [12.87, 10.79, 10.79] },
  { from: '2024-08-01', partial: [8.03, 6.95, 5.68], full: [12.73, 10.68, 10.68] },
  { from: '2025-02-01', partial: [7.94, 6.88, 5.62], full: [12.6, 10.56, 10.56] },
  { from: '2025-08-01', partial: [7.86, 6.8, 5.56], full: [12.47, 10.45, 10.45] },
  { from: '2026-02-01', partial: [7.78, 6.73, 5.5], full: [12.34, 10.35, 10.35] },
  { from: '2026-08-01', partial: [7.7, 6.66, 5.44], full: [12.22, 10.24, 10.24] },
];
// The EEG 2023 applies to the systems commissioned until 31 December 2026.
export const DE_EEG_END = '2026-12-31';
const DE_BANDS = [10, 40, 100];

const CURRENCY = {
  EUR: { unit: 'euro', symbol: '€' },
  GBP: { unit: 'pound-sterling', symbol: '£' },
};

/** The entry of a dated table in force on `date` (YYYY-MM-DD), or null. */
function inForce(table, date) {
  let found = null;
  for (const entry of table) {
    if (entry.from <= date) {
      found = entry;
    }
  }
  return found;
}

/** End date (inclusive) of a table entry: the day before the next one. */
function endOf(table, entry, last) {
  const next = table[table.indexOf(entry) + 1];
  if (!next) {
    return last ?? null;
  }
  const day = new Date(`${next.from}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() - 1);
  return day.toISOString().slice(0, 10);
}

/**
 * How many full contract years have passed on `date`: 0 during the first
 * year. Without a contract start date, 0.
 * @param {string|null} start YYYY-MM-DD
 * @param {string} date YYYY-MM-DD
 */
export function contractYearsElapsed(start, date) {
  if (!start || date < start) {
    return 0;
  }
  const year = Number(date.slice(0, 4));
  const years = year - Number(start.slice(0, 4));
  return date.slice(5) >= anniversary(start, year) ? years : years - 1;
}

const isLeap = (year) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** "MM-DD" of the anniversary of `start` in `year`: 29 February → 28 February. */
function anniversary(start, year) {
  const monthDay = start.slice(5);
  return monthDay === '02-29' && !isLeap(year) ? '02-28' : monthDay;
}

/**
 * The key of the contract year `date` falls in: the anniversary that opened
 * it (YYYY-MM-DD) when the contract start is known, the calendar year
 * otherwise. The S21 cap counts per contract year.
 * @param {string|null} start
 * @param {string} date
 */
export function contractYearKey(start, date) {
  if (!start || date < start) {
    return date.slice(0, 4);
  }
  const year = Number(start.slice(0, 4)) + contractYearsElapsed(start, date);
  return `${year}-${anniversary(start, year)}`;
}

const round = (value, digits) => {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
};

/**
 * @typedef {object} Tariff
 * @property {true} ok
 * @property {'fr-s21'|'fr-2026'|'de-eeg'|'gb-seg'} scheme
 * @property {'EUR'|'GBP'} currency
 * @property {string} unit Gladys unit of the money features
 * @property {string} symbol
 * @property {number} cents the rate in cents (c€, ct, p) per kWh
 * @property {number} rate the rate in currency units per kWh
 * @property {boolean} custom the rate typed by the user
 * @property {number|null} tableCents the rate of the tables, when known
 * @property {string|null} band "≤ 9 kWc", "10 + 30 + 5 kW"...
 * @property {{from: string, to: string|null}|null} period
 * @property {number|null} capKwh kWh per contract year paid the full rate
 * @property {number|null} capRate rate beyond the cap, currency units per kWh
 * @property {string} source official source of the table
 */

/**
 * @typedef {object} TariffProblem
 * @property {false} ok
 * @property {string} problem key of PROBLEMS in src/i18n.js
 */

/**
 * The rate an installation is paid on `date`.
 * @param {ReturnType<import('./config.js').normalizeConfig>} config
 * @param {string} date YYYY-MM-DD, the local date of the injection
 * @returns {Tariff|TariffProblem}
 */
export function resolveTariff(config, date) {
  if (config.country === 'gb') {
    return resolveGb(config);
  }
  if (config.custom_rate === null && config.raw.custom_rate !== '') {
    return { ok: false, problem: 'customRateUnreadable' };
  }
  if (config.peak_power === null || config.peak_power === 0) {
    return { ok: false, problem: config.raw.peak_power ? 'powerUnreadable' : 'powerMissing' };
  }
  if (config.request_date === null) {
    return { ok: false, problem: config.raw.request_date ? 'dateUnreadable' : 'dateMissing' };
  }
  if (config.contract_start === null && config.raw.contract_start !== '') {
    return { ok: false, problem: 'contractStartUnreadable' };
  }
  const table =
    config.country === 'de' ? resolveDe(config) : resolveFr(config, date ?? config.request_date);
  if (!table.ok) {
    // A rate typed by the user covers a case the tables do not (an older
    // arrêté, a system over 100 kW...).
    return config.custom_rate !== null ? custom(config, 'EUR', null, table.source) : table;
  }
  if (config.custom_rate !== null) {
    return { ...custom(config, 'EUR', table.cents, table.source), ...capOf(table) };
  }
  return table;
}

const capOf = (tariff) => ({ capKwh: tariff.capKwh, capRate: tariff.capRate });

function custom(config, currency, tableCents, source) {
  return {
    ok: true,
    scheme: config.country === 'de' ? 'de-eeg' : config.country === 'gb' ? 'gb-seg' : 'fr-s21',
    currency,
    ...CURRENCY[currency],
    cents: config.custom_rate,
    rate: config.custom_rate / 100,
    custom: true,
    tableCents,
    band: null,
    period: null,
    capKwh: null,
    capRate: null,
    source: source ?? SOURCES[config.country],
  };
}

function resolveGb(config) {
  if (config.custom_rate === null) {
    return {
      ok: false,
      problem: config.raw.custom_rate ? 'customRateUnreadable' : 'segRateMissing',
    };
  }
  return custom(config, 'GBP', null, SOURCES.gb);
}

function resolveFr(config, date) {
  const power = config.peak_power;
  const request = config.request_date;
  const base = { ok: false, source: SOURCES.fr };
  if (power > 100) {
    return { ...base, problem: 'frOver100' };
  }
  if (request < FR_S21_START) {
    return { ...base, problem: 'frBeforeS21' };
  }
  const total = config.sale_type === 'total';
  const bands = total ? FR_TOTAL_BANDS : FR_SURPLUS_BANDS;
  const index = bands.findIndex((limit) => power <= limit);
  const band = `≤ ${bands[index]} kWc`;

  if (request >= FR_2026.from) {
    if (total && power <= 9) {
      return { ...base, problem: 'frTotalUpTo9' };
    }
    const years = contractYearsElapsed(config.contract_start, date);
    const cents = round(FR_2026.rate * (1 + FR_2026.yearly_rise) ** years, 4);
    return {
      ok: true,
      scheme: 'fr-2026',
      currency: 'EUR',
      ...CURRENCY.EUR,
      cents,
      rate: cents / 100,
      custom: false,
      tableCents: cents,
      band,
      period: { from: FR_2026.from, to: null },
      capKwh: null,
      capRate: null,
      source: SOURCES.fr,
    };
  }

  const entry = inForce(FR_S21, request);
  const cents = (total ? entry.total : entry.surplus)[index];
  if (cents === null) {
    return { ...base, problem: 'frTotalUpTo9' };
  }
  const cap = inForce(FR_CAP_RATES, request);
  return {
    ok: true,
    scheme: 'fr-s21',
    currency: 'EUR',
    ...CURRENCY.EUR,
    cents,
    rate: cents / 100,
    custom: false,
    tableCents: cents,
    band,
    period: { from: entry.from, to: endOf(FR_S21, entry, '2026-06-04') },
    capKwh: power * FR_CAP_HOURS,
    capRate: cap.rate / 100,
    source: SOURCES.fr,
  };
}

/**
 * The EEG rate of a system, band by band: 15 kW = 10 kW at the first rate
 * and 5 kW at the second, weighted.
 * @param {number} power kW
 * @param {number[]} rates by band
 */
export function weightedEegRate(power, rates) {
  let lower = 0;
  let sum = 0;
  DE_BANDS.forEach((upper, i) => {
    const share = Math.max(0, Math.min(power, upper) - lower);
    sum += share * rates[i];
    lower = upper;
  });
  return sum / power;
}

function resolveDe(config) {
  const power = config.peak_power;
  const date = config.request_date;
  const base = { ok: false, source: SOURCES.de };
  if (power > 100) {
    return { ...base, problem: 'deOver100' };
  }
  if (date < DE_EEG[0].from || date > DE_EEG_END) {
    return { ...base, problem: 'deOutOfTables' };
  }
  const entry = inForce(DE_EEG, date);
  const rates = config.sale_type === 'total' ? entry.full : entry.partial;
  const cents = round(weightedEegRate(power, rates), 4);
  const parts = [];
  let lower = 0;
  for (const upper of DE_BANDS) {
    const share = Math.max(0, Math.min(power, upper) - lower);
    if (share > 0) {
      parts.push(String(round(share, 2)).replace('.', ','));
    }
    lower = upper;
  }
  return {
    ok: true,
    scheme: 'de-eeg',
    currency: 'EUR',
    ...CURRENCY.EUR,
    cents,
    rate: cents / 100,
    custom: false,
    tableCents: cents,
    band: `${parts.join(' + ')} kW`,
    period: { from: entry.from, to: endOf(DE_EEG, entry, DE_EEG_END) },
    capKwh: null,
    capRate: null,
    source: SOURCES.de,
  };
}

/**
 * The money earned for `kwh` injected, given what the contract year already
 * counted: the S21 cap pays the kWh beyond it at its flat rate.
 * @param {Tariff} tariff
 * @param {number} kwh
 * @param {number} yearKwhBefore kWh already counted in the contract year
 */
export function priceInjection(tariff, kwh, yearKwhBefore) {
  if (tariff.capKwh === null || tariff.capRate === null) {
    return kwh * tariff.rate;
  }
  const underCap = Math.max(0, Math.min(kwh, tariff.capKwh - yearKwhBefore));
  return underCap * tariff.rate + (kwh - underCap) * tariff.capRate;
}
