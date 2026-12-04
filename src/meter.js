// -----------------------------------------------------------------------------
// The injection meter as the integration sees it: the readings of an index
// (kWh injected since the meter was installed) that a scene or the user
// reports, and the energy and money they add up to, per day, month, year and
// contract year.
//
// Gladys does not let an integration read another integration's devices: the
// index of a Linky, a Shelly EM or an inverter reaches us through a scene
// ("Get the last value" of that device, then our "Report the injection
// index" action with {{0.0.last_value}}), or by hand. The energy between two
// readings is counted on the local day of the second one: a scene reporting
// every hour, or at each change, keeps the days exact.
//
// Kept in /data/meter.json (the one writable volume), written atomically.
// -----------------------------------------------------------------------------

import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { priceInjection } from './tariffs.js';

const VERSION = 1;
const HOUR = 3600 * 1000;
// A reading may hold a little more than the peak power over the elapsed
// time (rounding of the source, clocks): beyond, it is a unit mistake (Wh
// typed as kWh) or another meter, and it is refused.
const PLAUSIBLE_FACTOR = 1.1;
const PLAUSIBLE_SLACK_KWH = 1;

// `readings`: how many readings counted energy in the period (a day without
// one sends no daily summary).
const emptyTotals = () => ({ kwh: 0, revenue: 0, readings: 0 });

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

function emptyState() {
  return {
    version: VERSION,
    currency: null,
    baseline: null,
    day: { date: null, ...emptyTotals() },
    month: { key: null, ...emptyTotals() },
    year: { key: null, ...emptyTotals() },
    contract_year: { key: null, kwh: 0 },
    yesterday: null,
    summary_sent: null,
    stale_notified: false,
  };
}

/**
 * @param {string} dataDir
 */
export function createMeter(dataDir) {
  const file = join(dataDir, 'meter.json');
  let state = emptyState();

  /**
   * Reads /data/meter.json. A file that cannot be read as a meter is set
   * aside as meter.json.bad and counting starts again, rather than stopping
   * the integration.
   * @returns {Promise<'loaded'|'empty'|'reset'>}
   */
  async function load() {
    let text;
    try {
      text = await readFile(file, 'utf8');
    } catch (err) {
      if (err.code === 'ENOENT') {
        return 'empty';
      }
      throw err;
    }
    try {
      const parsed = JSON.parse(text);
      const valid =
        isObject(parsed) &&
        parsed.version === VERSION &&
        ['day', 'month', 'year', 'contract_year'].every((key) => isObject(parsed[key])) &&
        (parsed.baseline === null || Number.isFinite(parsed.baseline?.index_kwh));
      if (!valid) {
        throw new Error('not a meter file');
      }
      const merged = { ...emptyState(), ...parsed };
      for (const key of ['day', 'month', 'year']) {
        merged[key] = { ...emptyTotals(), ...parsed[key] };
      }
      state = merged;
      return 'loaded';
    } catch {
      state = emptyState();
      await rename(file, `${file}.bad`).catch(() => {});
      return 'reset';
    }
  }

  async function save() {
    await mkdir(dataDir, { recursive: true });
    const tmp = `${file}.tmp`;
    await writeFile(tmp, JSON.stringify(state));
    await rename(tmp, file);
  }

  /**
   * Starts the day, month and year `date` falls in when they changed; the day
   * that ends is kept as "yesterday" for the daily summary.
   * @param {string} date local YYYY-MM-DD
   * @returns {boolean} something changed
   */
  function rollover(date) {
    // Only forward: a clock set back does not wipe the day.
    let changed = false;
    if (state.day.date === null || state.day.date < date) {
      if (state.day.date !== null) {
        state.yesterday = { ...state.day };
      }
      state.day = { date, ...emptyTotals() };
      changed = true;
    }
    const month = date.slice(0, 7);
    if (state.month.key === null || state.month.key < month) {
      state.month = { key: month, ...emptyTotals() };
      changed = true;
    }
    const year = date.slice(0, 4);
    if (state.year.key === null || state.year.key < year) {
      state.year = { key: year, ...emptyTotals() };
      changed = true;
    }
    return changed;
  }

  /**
   * One reading of the injection index.
   * @param {object} reading
   * @param {number} reading.indexKwh
   * @param {number} reading.at ms
   * @param {string} reading.date local date of `at`
   * @param {string} reading.contractYear key of the contract year of `at`
   * @param {import('./tariffs.js').Tariff} reading.tariff
   * @param {number|null} reading.maxKw peak power, for the plausibility check
   * @returns {{ status: 'baseline'|'counted'|'restart'|'implausible', kwh: number, revenue: number, hours?: number }}
   */
  function record({ indexKwh, at, date, contractYear, tariff, maxKw }) {
    rollover(date);
    useCurrency(tariff.currency, date);
    if (state.contract_year.key !== contractYear) {
      state.contract_year = { key: contractYear, kwh: 0 };
    }

    const previous = state.baseline;
    if (previous === null) {
      state.baseline = { index_kwh: indexKwh, at };
      state.stale_notified = false;
      return { status: 'baseline', kwh: 0, revenue: 0 };
    }
    const kwh = indexKwh - previous.index_kwh;
    if (kwh < 0) {
      // A lower index: a new meter, or a source that restarted from zero.
      state.baseline = { index_kwh: indexKwh, at };
      state.stale_notified = false;
      return { status: 'restart', kwh: 0, revenue: 0 };
    }
    const hours = Math.max(0, (at - previous.at) / HOUR);
    if (maxKw && kwh > maxKw * hours * PLAUSIBLE_FACTOR + PLAUSIBLE_SLACK_KWH) {
      // The baseline stays: the next right reading counts from it.
      return { status: 'implausible', kwh, revenue: 0, hours };
    }
    const revenue = priceInjection(tariff, kwh, state.contract_year.kwh);
    state.contract_year.kwh += kwh;
    for (const totals of [state.day, state.month, state.year]) {
      totals.kwh += kwh;
      totals.revenue += revenue;
      totals.readings += 1;
    }
    state.baseline = { index_kwh: indexKwh, at };
    state.stale_notified = false;
    return { status: 'counted', kwh, revenue };
  }

  /**
   * The totals are kept in one currency: another one (a new country) starts
   * them again rather than mixing euros and pounds.
   * @param {string} currency
   * @param {string} date local YYYY-MM-DD
   * @returns {boolean} the totals were reset
   */
  function useCurrency(currency, date) {
    if (state.currency === currency) {
      return false;
    }
    const reset = state.currency !== null;
    if (reset) {
      state.day = { date, ...emptyTotals() };
      state.month = { key: date.slice(0, 7), ...emptyTotals() };
      state.year = { key: date.slice(0, 4), ...emptyTotals() };
      state.yesterday = null;
    }
    state.currency = currency;
    return true;
  }

  /** Forget the baseline: the next reading starts again from zero energy. */
  function restart() {
    state.baseline = null;
  }

  return {
    load,
    save,
    rollover,
    useCurrency,
    record,
    restart,
    get state() {
      return state;
    },
  };
}
