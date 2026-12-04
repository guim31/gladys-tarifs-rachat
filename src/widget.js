// -----------------------------------------------------------------------------
// Dashboard widget (manifest `widgets`, Gladys 5.1+, the reading form 5.2+):
// the tariff and what it earned.
//
// Inline values, not device-bound tiles: the widget works before the device is
// added, and an inline tile shows "€/kWh" where a device tile could only say
// "€". Layout, within the core budget (8 components, 2 texts, 6 tiles):
//   caption   the scheme and band ("S21 · surplus · ≤ 9 kWc")
//   tiles     rate, revenue today, this month, this year
//   status    energy injected today / month / year, last reading, cap
//             (setting `show_energy`)
//   button    "Enter a reading", a form with the index (setting `show_button`)
// -----------------------------------------------------------------------------

import { WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { formatMoney, formatNumber, pick, TEXT } from './i18n.js';

export const WIDGET = { FEED_IN: 'feed_in' };
export const WIDGET_ACTION = { RECORD: 'record_reading' };

const SCHEME_LABEL = {
  'fr-s21': 'S21',
  'fr-2026': 'S21 (2026)',
  'de-eeg': 'EEG 2023',
  'gb-seg': 'SEG',
};

const SALE_LABEL = {
  surplus: { en: 'surplus', fr: 'surplus', de: 'Überschuss', es: 'excedentes' },
  total: { en: 'total sale', fr: 'vente totale', de: 'Volleinspeisung', es: 'venta total' },
};

const asBoolean = (value, fallback) =>
  value === true || value === 'true'
    ? true
    : value === false || value === 'false'
      ? false
      : fallback;

/**
 * @param {object} options
 * @param {import('./tariffs.js').Tariff|null} options.tariff
 * @param {object|null} options.problem multi-language reason when no tariff
 * @param {object} options.meter the meter state
 * @param {ReturnType<import('./config.js').normalizeConfig>} options.config
 * @param {string} options.language the user's language, sent by the core
 * @param {Record<string, unknown>} [options.settings] widget settings
 * @param {string} [options.timeZone]
 */
export function buildWidgetContent({
  tariff,
  problem,
  meter,
  config,
  language,
  settings = {},
  timeZone,
}) {
  const t = (text) => pick(text, language);
  const components = [];
  const currency = tariff?.currency ?? meter.currency ?? (config.country === 'gb' ? 'GBP' : 'EUR');
  const money = (value) => formatMoney(value, currency, language);
  const symbol = currency === 'GBP' ? '£' : '€';

  if (tariff) {
    const parts = [SCHEME_LABEL[tariff.scheme]];
    if (config.country !== 'gb') {
      parts.push(t(SALE_LABEL[config.sale_type]));
    }
    if (tariff.band) {
      parts.push(tariff.band);
    }
    components.push({ type: 'text', variant: 'caption', text: parts.join(' · ') });
    components.push({
      type: 'value',
      label: t(TEXT.rate),
      value: Math.round(tariff.rate * 100000) / 100000,
      unit: `${symbol}/kWh`,
      icon: 'sun',
    });
  } else {
    components.push({ type: 'text', variant: 'body', text: t(problem ?? TEXT.noTariff) });
  }

  const tile = (label, value, icon) =>
    components.push({
      type: 'value',
      label: t(label),
      value: Math.round(value * 100) / 100,
      unit: symbol,
      icon,
    });
  tile(TEXT.today, meter.day.revenue, 'trending-up');
  tile(TEXT.month, meter.month.revenue, 'calendar');
  tile(TEXT.year, meter.year.revenue, 'bar-chart-2');

  if (asBoolean(settings.show_energy, true)) {
    const kwh = (value) => `${formatNumber(value, language, 1)} kWh`;
    const at = meter.baseline?.at;
    const items = [
      {
        label: t(TEXT.injectedToday),
        value: kwh(meter.day.kwh),
        icon: 'sun',
        color: WIDGET_COLORS.SUCCESS,
      },
      {
        label: t(TEXT.injectedMonth),
        value: kwh(meter.month.kwh),
        icon: 'sun',
        color: WIDGET_COLORS.SUCCESS,
      },
      {
        label: t(TEXT.injectedYear),
        value: kwh(meter.year.kwh),
        icon: 'sun',
        color: WIDGET_COLORS.SUCCESS,
      },
      {
        label: t(TEXT.lastReading),
        value: at
          ? new Intl.DateTimeFormat(language, {
              dateStyle: 'short',
              timeStyle: 'short',
              timeZone,
            }).format(new Date(at))
          : t(TEXT.never),
        icon: 'clock',
        color: at ? WIDGET_COLORS.NEUTRAL : WIDGET_COLORS.WARNING,
      },
    ];
    if (tariff?.capKwh && meter.contract_year.kwh >= tariff.capKwh) {
      items.push({
        label: t(TEXT.capReached),
        value: `${money(tariff.capRate)}/kWh`,
        icon: 'alert-triangle',
        color: WIDGET_COLORS.WARNING,
      });
    }
    components.push({ type: 'status', items });
  }

  if (asBoolean(settings.show_button, true)) {
    components.push({
      type: 'button',
      label: t(TEXT.enterReading),
      icon: 'edit-3',
      style: 'secondary',
      action: {
        key: WIDGET_ACTION.RECORD,
        fields: [{ key: 'index', type: 'string', label: TEXT.indexLabel, required: true }],
      },
    });
  }

  return { ttl_seconds: 300, components };
}
