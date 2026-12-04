// -----------------------------------------------------------------------------
// The one device: the feed-in tariff of the installation and what it earned.
//
// Its external id is built on a fixed platform id ("installation"): changing
// the country, the power or the dates keeps the device, its history and the
// scenes using it. Feature keys are forever, like the ids built on them.
//
// Every feature is a read-only `currency/decimal` sensor (Gladys has no
// €/kWh unit: the name carries it). The unit follows the currency of the
// country (euro, pound sterling); switching between them changes the
// structure, and the Discovery tab offers "Update".
//
// No poll: the values change when a reading arrives or a day begins, both
// handled by the container (src/app.js), so `should_poll` is false.
// -----------------------------------------------------------------------------

import { DEVICE_FEATURE_CATEGORIES, DEVICE_FEATURE_TYPES } from '@gladysassistant/integration-sdk';
import { featureNames } from './i18n.js';

const DEVICE_TYPE = 'feed-in';
const PLATFORM_ID = 'installation';

export const FEATURE = {
  RATE: 'rate',
  REVENUE_TODAY: 'revenue_today',
  REVENUE_MONTH: 'revenue_month',
  REVENUE_YEAR: 'revenue_year',
};

// Display bounds only (the core never applies them). A rate stays well under
// one currency unit per kWh; 100 kWp sold in full at the best S21 rate earns
// about 25,000 € a year.
const RATE_BOUNDS = { min: 0, max: 1 };
const REVENUE_BOUNDS = {
  [FEATURE.REVENUE_TODAY]: { min: 0, max: 500 },
  [FEATURE.REVENUE_MONTH]: { min: 0, max: 10000 },
  [FEATURE.REVENUE_YEAR]: { min: 0, max: 100000 },
};

const UNITS = { EUR: 'euro', GBP: 'pound-sterling' };
const SYMBOLS = { EUR: '€', GBP: '£' };

/** @param {object} gladys */
export function deviceIds(gladys) {
  return gladys.externalIds(DEVICE_TYPE, PLATFORM_ID);
}

/** The currency of a configuration, whatever its tariff resolves to. */
export function currencyOf(config) {
  return config.country === 'gb' ? 'GBP' : 'EUR';
}

/**
 * @param {object} gladys
 * @param {ReturnType<import('./config.js').normalizeConfig>} config
 */
export function buildDevice(gladys, config) {
  const ids = deviceIds(gladys);
  const currency = currencyOf(config);
  const names = featureNames(config.language, SYMBOLS[currency]);
  const money = (key, bounds) => ({
    name: names[key],
    external_id: ids.feature(key),
    category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
    type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
    unit: UNITS[currency],
    ...bounds,
    read_only: true,
    has_feedback: false,
    keep_history: true,
  });
  return {
    name: names.rate.replace(/ \(.*\)$/, ''),
    external_id: ids.device,
    model: 'Feed-in tariff',
    should_poll: false,
    features: [
      money(FEATURE.RATE, RATE_BOUNDS),
      money(FEATURE.REVENUE_TODAY, REVENUE_BOUNDS[FEATURE.REVENUE_TODAY]),
      money(FEATURE.REVENUE_MONTH, REVENUE_BOUNDS[FEATURE.REVENUE_MONTH]),
      money(FEATURE.REVENUE_YEAR, REVENUE_BOUNDS[FEATURE.REVENUE_YEAR]),
    ],
  };
}

const round = (value, digits) => Math.round(value * 10 ** digits) / 10 ** digits;

/**
 * The states of the device. Without a tariff the rate is left out: the
 * feature keeps its last value rather than a made-up one. Revenues are in
 * cents, the rate to the hundredth of a cent.
 * @param {object} gladys
 * @param {import('./tariffs.js').Tariff|null} tariff
 * @param {object} totals the meter state
 */
export function buildStates(gladys, tariff, totals) {
  const ids = deviceIds(gladys);
  const states = [];
  const add = (key, value) =>
    states.push({ device_feature_external_id: ids.feature(key), state: value });
  if (tariff) {
    add(FEATURE.RATE, round(tariff.rate, 6));
  }
  add(FEATURE.REVENUE_TODAY, round(totals.day.revenue, 2));
  add(FEATURE.REVENUE_MONTH, round(totals.month.revenue, 2));
  add(FEATURE.REVENUE_YEAR, round(totals.year.revenue, 2));
  return states;
}
