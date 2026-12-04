// -----------------------------------------------------------------------------
// The embedded tables against the official files, and the rules that pick a
// rate. The fixtures in test/fixtures/official/ are the published values,
// extracted unrounded from:
//   - CRE, Tarifs_metropole.zip, "Tarifs Métropole S21 - T19.xlsx"
//     https://www.cre.fr/documents/open-data/arretes-tarifaires-photovoltaiques-en-metropole.html
//   - Bundesnetzagentur, "VergSaetzeAug26bisDez26.xlsx"
//     https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/ErneuerbareEnergien/EEG_Foerderung/start.html
// A new quarterly CRE publication: refresh the fixture, then the table.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { normalizeConfig, parseDate, parseDecimal } from '../src/config.js';
import {
  contractYearKey,
  contractYearsElapsed,
  DE_EEG,
  FR_2026,
  FR_S21,
  priceInjection,
  resolveTariff,
  weightedEegRate,
} from '../src/tariffs.js';

const fixture = async (name) =>
  JSON.parse(await readFile(new URL(`./fixtures/official/${name}`, import.meta.url), 'utf8'));
const cre = await fixture('cre-s21-t19.json');
const bnetza = await fixture('bnetza-eeg-solar-2026-08.json');

// Half-up to the cent, robust to the binary noise of the spreadsheets (7.0249999 → 7.03).
const cents = (value) => Math.round(value * 100 + 1e-6) / 100;

test('the French S21 table is the CRE publication, period by period', () => {
  // Case B of 2022 is the opt-in of the arrêté du 28 juillet 2022: the table keeps case A.
  const periods = cre.periods.filter((p) => p.case !== 'B');
  assert.equal(FR_S21.length, periods.length);
  periods.forEach((official, i) => {
    const ours = FR_S21[i];
    assert.equal(ours.from, official.from, `period ${i}`);
    const total = ['3', '9', '36', '100'].map((k) =>
      official.total[k] === null ? null : cents(official.total[k]),
    );
    assert.deepEqual(ours.total, total, `total sale from ${official.from}`);
    assert.deepEqual(
      ours.surplus,
      ['9', '100'].map((k) => cents(official.surplus[k])),
      `surplus from ${official.from}`,
    );
  });
});

test('the 2026 single rate is the one of the CRE file', () => {
  const official = cre.from_2026_06_05;
  assert.match(official.label, /05\/06\/2026/);
  assert.equal(FR_2026.from, '2026-06-05');
  for (const value of [official.surplus['9'], official.surplus['100'], official.total['36']]) {
    assert.equal(cents(value), FR_2026.rate);
  }
  // Total sale up to 9 kWc: no rate.
  assert.equal(official.total['9'], '/');
});

test('the German EEG table is the Bundesnetzagentur publication', () => {
  assert.equal(DE_EEG.length, bnetza.periods.length);
  bnetza.periods.forEach((official, i) => {
    const ours = DE_EEG[i];
    assert.equal(ours.from, official.from);
    assert.deepEqual(
      ours.partial,
      ['10', '40', '100'].map((k) => cents(official.partial[k])),
      `Teileinspeisung from ${official.from}`,
    );
    assert.deepEqual(
      ours.full,
      ['10', '40', '100'].map((k) => cents(official.full[k])),
      `Volleinspeisung from ${official.from}`,
    );
  });
});

const fr = (overrides) =>
  normalizeConfig({ country: 'fr', sale_type: 'surplus', peak_power: '6', ...overrides });

test('France: the band and the request quarter pick the rate', () => {
  const cases = [
    // [sale, power, request date, c€/kWh]
    ['surplus', '3', '2021-10-09', 10],
    ['surplus', '9', '2023-05-01', 13.39],
    ['surplus', '9,01', '2023-05-01', 8.03],
    ['surplus', '6', '2025-03-27', 12.69],
    ['surplus', '6', '28/03/2025', 4],
    ['surplus', '36', '2025-07-01', 7.31],
    ['surplus', '100', '2026-06-04', 4.73],
    ['total', '3', '2023-02-15', 23.49],
    ['total', '3,5', '2023-02-15', 19.96],
    ['total', '20', '2024-11-30', 13.02],
    ['total', '80', '2026-01-01', 7.92],
  ];
  for (const [sale, power, date, expected] of cases) {
    const tariff = resolveTariff(
      fr({ sale_type: sale, peak_power: power, request_date: date }),
      date,
    );
    assert.equal(tariff.ok, true, `${sale} ${power} ${date}`);
    assert.equal(tariff.cents, expected, `${sale} ${power} ${date}`);
    assert.equal(tariff.currency, 'EUR');
    assert.equal(tariff.scheme, 'fr-s21');
  }
});

test('France: the S21 cap is 1,600 hours at the peak power, 5 then 4 c€/kWh beyond', () => {
  const before = resolveTariff(fr({ request_date: '2024-05-15' }), '2026-05-15');
  assert.equal(before.capKwh, 9600);
  assert.equal(before.capRate, 0.05);
  const after = resolveTariff(
    fr({ sale_type: 'total', peak_power: '20', request_date: '2025-04-02' }),
    '2026-01-01',
  );
  assert.equal(after.capKwh, 32000);
  assert.equal(after.capRate, 0.04);
  // 100 kWh, 40 of them under the cap: 40 × 13.01 c€ + 60 × 5 c€.
  assert.equal(Math.round(priceInjection(before, 100, 9560) * 10000) / 10000, 8.204);
  assert.equal(priceInjection(before, 10, 0), 10 * 0.1301);
});

test('France: from 5 June 2026, 1.1 c€/kWh raised by 2 % each contract year', () => {
  const config = fr({ request_date: '2026-06-05', contract_start: '2026-09-01' });
  // photovoltaique.info: 1.12 c€ in year 2, 1.31 in year 10, 1.60 in year 20.
  const rate = (date) => resolveTariff(config, date).cents;
  assert.equal(rate('2026-12-01'), 1.1);
  assert.equal(Math.round(rate('2027-09-01') * 100) / 100, 1.12);
  assert.equal(Math.round(rate('2035-09-01') * 100) / 100, 1.31);
  assert.equal(Math.round(rate('2045-09-01') * 100) / 100, 1.6);
  assert.equal(rate('2027-08-31'), 1.1);
  const tariff = resolveTariff(config, '2027-01-01');
  assert.equal(tariff.scheme, 'fr-2026');
  assert.equal(tariff.capKwh, null);
  // Total sale up to 9 kWc stays excluded; above, the same single rate.
  assert.equal(
    resolveTariff(fr({ sale_type: 'total', request_date: '2026-07-01' }), '2026-08-01').ok,
    false,
  );
  assert.equal(
    resolveTariff(
      fr({ sale_type: 'total', peak_power: '12', request_date: '2026-07-01' }),
      '2026-08-01',
    ).cents,
    1.1,
  );
});

test('France: what the tables do not cover asks for the contract rate', () => {
  const problem = (overrides) => resolveTariff(fr(overrides), '2026-05-15').problem;
  assert.equal(problem({ request_date: '2021-10-08' }), 'frBeforeS21');
  assert.equal(problem({ request_date: '2024-01-10', peak_power: '150' }), 'frOver100');
  assert.equal(problem({ request_date: '2025-05-01', sale_type: 'total' }), 'frTotalUpTo9');
  assert.equal(problem({ request_date: '' }), 'dateMissing');
  assert.equal(problem({ request_date: '31/02/2024' }), 'dateUnreadable');
  assert.equal(problem({ request_date: '2024-01-10', peak_power: '' }), 'powerMissing');
  assert.equal(problem({ request_date: '2024-01-10', peak_power: 'six' }), 'powerUnreadable');
  assert.equal(problem({ request_date: '2024-01-10', custom_rate: 'abc' }), 'customRateUnreadable');
  // The contract rate covers them, and keeps the S21 cap when the tables know it.
  const older = resolveTariff(fr({ request_date: '2019-03-01', custom_rate: '10' }), '2026-05-15');
  assert.equal(older.ok, true);
  assert.equal(older.rate, 0.1);
  assert.equal(older.custom, true);
  const indexed = resolveTariff(
    fr({ request_date: '2023-05-10', custom_rate: '14,02' }),
    '2026-05-15',
  );
  assert.equal(indexed.cents, 14.02);
  assert.equal(indexed.tableCents, 13.39);
  assert.equal(indexed.capKwh, 9600);
});

test('Germany: the EEG rate is weighted band by band', () => {
  // 15 kW Teileinspeisung commissioned in March 2026: 10 × 7.78 + 5 × 6.73, over 15.
  assert.equal(weightedEegRate(15, [7.78, 6.73, 5.5]), (10 * 7.78 + 5 * 6.73) / 15);
  const de = (overrides) =>
    normalizeConfig({
      country: 'de',
      sale_type: 'surplus',
      peak_power: '15',
      request_date: '15.03.2026',
      ...overrides,
    });
  const tariff = resolveTariff(de(), '2026-05-15');
  assert.equal(tariff.scheme, 'de-eeg');
  assert.equal(tariff.cents, Math.round(((10 * 7.78 + 5 * 6.73) / 15) * 10000) / 10000);
  assert.equal(tariff.band, '10 + 5 kW');
  assert.equal(resolveTariff(de({ peak_power: '8' }), '2026-05-15').cents, 7.78);
  assert.equal(
    resolveTariff(de({ peak_power: '8', sale_type: 'total' }), '2026-05-15').cents,
    12.34,
  );
  assert.equal(
    resolveTariff(de({ request_date: '2026-08-01', peak_power: '8' }), '2026-09-01').cents,
    7.7,
  );
  assert.equal(
    resolveTariff(de({ request_date: '2022-06-01' }), '2026-05-15').problem,
    'deOutOfTables',
  );
  assert.equal(
    resolveTariff(de({ request_date: '2027-01-01' }), '2027-01-01').problem,
    'deOutOfTables',
  );
  assert.equal(resolveTariff(de({ peak_power: '120' }), '2026-05-15').problem, 'deOver100');
});

test('United Kingdom: the SEG rate is the one typed, in pence', () => {
  const missing = resolveTariff(normalizeConfig({ country: 'gb' }), '2026-05-15');
  assert.equal(missing.problem, 'segRateMissing');
  const tariff = resolveTariff(normalizeConfig({ country: 'gb', custom_rate: '15' }), '2026-05-15');
  assert.equal(tariff.ok, true);
  assert.equal(tariff.currency, 'GBP');
  assert.equal(tariff.unit, 'pound-sterling');
  assert.equal(tariff.rate, 0.15);
});

test('contract years start on the anniversary of the contract', () => {
  assert.equal(contractYearsElapsed('2024-09-01', '2025-08-31'), 0);
  assert.equal(contractYearsElapsed('2024-09-01', '2025-09-01'), 1);
  assert.equal(contractYearsElapsed(null, '2030-01-01'), 0);
  assert.equal(contractYearKey('2024-09-01', '2026-03-10'), '2025-09-01');
  assert.equal(contractYearKey(null, '2026-03-10'), '2026');
  assert.equal(contractYearKey('2024-02-29', '2025-02-28'), '2025-02-28');
  assert.equal(contractYearKey('2024-02-29', '2025-02-27'), '2024-02-29');
  assert.equal(contractYearsElapsed('2024-02-29', '2025-02-28'), 1);
});

test('typed numbers and dates', () => {
  assert.equal(parseDecimal('6,3'), 6.3);
  assert.equal(parseDecimal(' 6.3 kWc '), 6.3);
  assert.equal(parseDecimal('12'), 12);
  assert.equal(parseDecimal('-3'), null);
  assert.equal(parseDecimal('six'), null);
  assert.equal(parseDecimal(''), null);
  assert.equal(parseDate('2024-05-15'), '2024-05-15');
  assert.equal(parseDate('15/05/2024'), '2024-05-15');
  assert.equal(parseDate('1.2.2024'), '2024-02-01');
  assert.equal(parseDate('2024-02-30'), null);
  assert.equal(parseDate('May 15'), null);
});
