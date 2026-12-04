// -----------------------------------------------------------------------------
// The integration end to end against the SDK's fake Gladys: readings from a
// scene, from the configuration screen and from the widget, the revenues they
// make, the days that start, the scene triggers, the actions that fail in red.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { ACTION, SCENE_ACTION, TRIGGER } from '../src/app.js';
import { FEATURE } from '../src/device.js';
import { WIDGET, WIDGET_ACTION } from '../src/widget.js';
import { createWorld, FR_CONFIG, HOUR, last } from './helpers/world.js';

// 6 kWc surplus, request in May 2024: 13.01 c€/kWh.
const RATE = 0.1301;
const money = (value) => Math.round(value * 100) / 100;

test('the device publishes the rate as soon as it connects', async () => {
  const { gladys } = await createWorld();
  assert.equal(last(gladys, FEATURE.RATE), RATE);
  assert.equal(last(gladys, FEATURE.REVENUE_TODAY), 0);
  assert.equal(gladys.fake.connectionStatus.connected, true);
});

test('readings reported by a scene add up energy and revenue', async () => {
  const { gladys, clock } = await createWorld();
  let ack = await gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '1000' });
  assert.equal(ack.success, true);
  assert.deepEqual(ack.data.outputs ?? ack.data, { energy_kwh: 0, revenue: 0 });

  clock.advance(HOUR);
  ack = await gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '1003,5' });
  assert.equal(ack.success, true);
  const outputs = ack.data.outputs ?? ack.data;
  assert.equal(outputs.energy_kwh, 3.5);
  assert.equal(outputs.revenue, Math.round(3.5 * RATE * 10000) / 10000);

  // Wh, as a ZLinky reports it.
  clock.advance(HOUR);
  await gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '1005500', unit: 'wh' });
  assert.equal(last(gladys, FEATURE.REVENUE_TODAY), money(5.5 * RATE));
  assert.equal(last(gladys, FEATURE.REVENUE_MONTH), money(5.5 * RATE));
  assert.equal(last(gladys, FEATURE.REVENUE_YEAR), money(5.5 * RATE));
});

test('a reading the panels cannot have produced is refused, in red', async () => {
  const { gladys, clock } = await createWorld();
  await gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '1000' });
  clock.advance(HOUR);
  // 1000 kWh in one hour on 6 kWc: Wh sent as kWh.
  const ack = await gladys.fake.action(ACTION.RECORD_INDEX, { index: '2000' });
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /Refusé/);
  assert.match(ack.error.en, /Check the unit/);
  // The baseline stays: the right reading counts from it.
  const ok = await gladys.fake.action(ACTION.RECORD_INDEX, { index: '1004' });
  assert.equal(ok.success, true);
  assert.equal(last(gladys, FEATURE.REVENUE_TODAY), money(4 * RATE));
});

test('every manifest action fails in red on a bad input and answers in green otherwise', async () => {
  const { gladys } = await createWorld();
  let ack = await gladys.fake.action(ACTION.RECORD_INDEX, { index: 'abc' });
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /n'est pas un index/);
  ack = await gladys.fake.action(ACTION.RECORD_INDEX, {});
  assert.equal(ack.success, false);
  assert.ok(ack.error.de);
  ack = await gladys.fake.action(ACTION.RECORD_INDEX, { index: '12,5' });
  assert.equal(ack.success, true);
  assert.match(ack.data.message.fr, /Point de départ/);

  ack = await gladys.fake.action(ACTION.SHOW_TARIFF);
  assert.equal(ack.success, true);
  assert.match(ack.data.message.fr, /13,01 c€\/kWh/);
  assert.match(ack.data.message.fr, /≤ 9 kWc/);
  assert.match(ack.data.message.fr, /9\s600 kWh/);
  assert.match(ack.data.message.en, /cre\.fr/);

  ack = await gladys.fake.action(ACTION.RESTART_COUNTING);
  assert.equal(ack.success, true);
  assert.ok(ack.data.message.es);
});

test('without a usable configuration, the status and the actions say what is missing', async () => {
  const { gladys } = await createWorld({ config: { country: 'fr', peak_power: '6' } });
  assert.equal(gladys.fake.connectionStatus.connected, false);
  assert.match(gladys.fake.connectionStatus.message.fr, /date qui fixe le tarif/);
  const ack = await gladys.fake.action(ACTION.SHOW_TARIFF);
  assert.equal(ack.success, false);
  assert.match(ack.error.fr, /date qui fixe le tarif/);
  const scene = await gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '10' });
  assert.equal(scene.success, false);
  assert.equal(last(gladys, FEATURE.RATE), undefined);

  // Fixed from the configuration screen.
  await gladys.fake.configUpdated({ ...FR_CONFIG });
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.equal(last(gladys, FEATURE.RATE), RATE);
});

test('a new day starts at local midnight, and the daily summary describes the day that ended', async () => {
  const { gladys, clock, app } = await createWorld({ at: '2026-05-15T19:00:00Z' });
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '100' });
  clock.advance(2 * HOUR); // 23:00 in Paris
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '102' });
  assert.equal(last(gladys, FEATURE.REVENUE_TODAY), money(2 * RATE));

  clock.set('2026-05-15T22:00:30Z'); // 00:00:30 in Paris
  await app.tick();
  assert.equal(last(gladys, FEATURE.REVENUE_TODAY), 0);
  assert.equal(last(gladys, FEATURE.REVENUE_MONTH), money(2 * RATE));
  const summaries = gladys.fake.sceneEvents.filter((e) => e.key === TRIGGER.DAILY_SUMMARY);
  assert.equal(summaries.length, 1);
  assert.deepEqual(summaries[0].data, {
    date: '2026-05-15',
    energy_kwh: 2,
    revenue: money(2 * RATE),
    currency: 'EUR',
  });
  // Once only.
  clock.advance(60 * 1000);
  await app.tick();
  assert.equal(gladys.fake.sceneEvents.filter((e) => e.key === TRIGGER.DAILY_SUMMARY).length, 1);

  // A new month, then a new year.
  clock.set('2026-06-01T08:00:00Z');
  await app.tick();
  assert.equal(last(gladys, FEATURE.REVENUE_MONTH), 0);
  assert.equal(last(gladys, FEATURE.REVENUE_YEAR), money(2 * RATE));
});

test('"readings stopped" fires once after 24 hours without a reading, and again after the next gap', async () => {
  const { gladys, clock, app } = await createWorld();
  await gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '100' });
  clock.advance(23 * HOUR);
  await app.tick();
  const stopped = () => gladys.fake.sceneEvents.filter((e) => e.key === TRIGGER.READINGS_STOPPED);
  assert.equal(stopped().length, 0);
  clock.advance(HOUR);
  await app.tick();
  assert.equal(stopped().length, 1);
  assert.equal(stopped()[0].data.hours_since, 24);
  clock.advance(HOUR);
  await app.tick();
  assert.equal(stopped().length, 1);
  await gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '101' });
  clock.advance(25 * HOUR);
  await app.tick();
  assert.equal(stopped().length, 2);
});

test('the meter survives a restart of the container', async () => {
  const first = await createWorld();
  await first.gladys.fake.action(ACTION.RECORD_INDEX, { index: '500' });
  first.clock.advance(HOUR);
  await first.gladys.fake.action(ACTION.RECORD_INDEX, { index: '503' });
  const saved = JSON.parse(await readFile(join(first.dataDir, 'meter.json'), 'utf8'));
  assert.equal(saved.baseline.index_kwh, 503);

  const second = await createWorld({ dataDir: first.dataDir, at: '2026-05-15T11:30:00Z' });
  await second.gladys.fake.action(ACTION.RECORD_INDEX, { index: '504' });
  assert.equal(last(second.gladys, FEATURE.REVENUE_TODAY), money(4 * RATE));
});

test('the states are sent again when the user adds the device', async () => {
  const { gladys } = await createWorld({ created: false });
  assert.equal(last(gladys, FEATURE.RATE), undefined);
  const [device] = gladys.fake.discoveredDevices;
  await gladys.fake.deviceCreated(device);
  assert.equal(last(gladys, FEATURE.RATE), RATE);
  assert.ok(gladys.fake.widgetRefreshes.includes(WIDGET.FEED_IN));
});

test('the widget follows the core vocabulary, and its form records a reading', async () => {
  const { gladys, clock } = await createWorld();
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '100' });
  clock.advance(HOUR);
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '103' });

  for (const language of ['en', 'fr', 'de', 'es']) {
    const ack = await gladys.fake.widgetGet(WIDGET.FEED_IN, { language, settings: {} });
    assert.equal(ack.success, true);
    const content = ack.data.content;
    assert.deepEqual(validateWidgetContent(content), []);
    assert.ok(content.components.length <= 8);
    assert.ok(content.components.filter((c) => c.type === 'text').length <= 2);
    const tiles = content.components.filter((c) => c.type === 'value');
    assert.equal(tiles.length, 4);
    assert.equal(tiles[0].value, RATE);
    assert.equal(tiles[1].value, money(3 * RATE));
    for (const item of content.components.find((c) => c.type === 'status').items) {
      assert.ok(String(item.value).length <= 40 && item.label.length <= 40);
    }
  }

  const hidden = await gladys.fake.widgetGet(WIDGET.FEED_IN, {
    language: 'fr',
    settings: { show_energy: false, show_button: false },
  });
  assert.equal(
    hidden.data.content.components.filter((c) => c.type === 'status' || c.type === 'button').length,
    0,
  );

  clock.advance(HOUR);
  const ack = await gladys.fake.widgetAction(
    WIDGET.FEED_IN,
    WIDGET_ACTION.RECORD,
    {},
    { values: { index: '104' } },
  );
  assert.equal(ack.success, true);
  assert.equal(last(gladys, FEATURE.REVENUE_TODAY), money(4 * RATE));
  const failed = await gladys.fake.widgetAction(
    WIDGET.FEED_IN,
    WIDGET_ACTION.RECORD,
    {},
    { values: { index: 'x' } },
  );
  assert.equal(failed.success, false);
});

test('the S21 cap pays the kWh beyond 1,600 hours at the flat rate', async () => {
  // 1 kWc: cap of 1,600 kWh per calendar year (no contract start).
  const { gladys, clock } = await createWorld({ config: { ...FR_CONFIG, peak_power: '1' } });
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '0' });
  // 1,590 kWh spread over a long gap (plausible: 1 kW for 70 days).
  clock.advance(70 * 24 * HOUR);
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '1590' });
  clock.advance(48 * HOUR);
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '1610' });
  assert.equal(last(gladys, FEATURE.REVENUE_YEAR), money(1600 * RATE + 10 * 0.05));
});

test('switching to the United Kingdom changes the currency of the features', async () => {
  const { gladys } = await createWorld();
  await gladys.fake.configUpdated({ country: 'gb', custom_rate: '15', language: 'en' });
  const [device] = gladys.fake.discoveredDevices;
  assert.ok(device.features.every((f) => f.unit === 'pound-sterling'));
  assert.match(device.features[0].name, /£\/kWh/);
  assert.equal(last(gladys, FEATURE.RATE), 0.15);
});

test('an unreadable meter file is set aside, and the integration keeps running', async () => {
  const { mkdtempSync, writeFileSync, existsSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const dataDir = mkdtempSync(join(tmpdir(), 'gladys-tarifs-rachat-bad-'));
  writeFileSync(join(dataDir, 'meter.json'), '{"version":1,"day":null');
  const { gladys, clock, app } = await createWorld({ dataDir });
  assert.equal(gladys.fake.connectionStatus.connected, true);
  assert.ok(existsSync(join(dataDir, 'meter.json.bad')));
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '10' });
  clock.advance(HOUR);
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '11' });
  await app.tick();
  assert.equal(last(gladys, FEATURE.REVENUE_TODAY), money(RATE));
});

test('a refused reading does not fire "readings stopped" again, and a day without reading sends no summary', async () => {
  const { gladys, clock, app } = await createWorld();
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '100' });
  clock.advance(25 * HOUR);
  await app.tick();
  const stopped = () => gladys.fake.sceneEvents.filter((e) => e.key === TRIGGER.READINGS_STOPPED);
  assert.equal(stopped().length, 1);
  const ack = await gladys.fake.action(ACTION.RECORD_INDEX, { index: '100000' });
  assert.equal(ack.success, false);
  clock.advance(HOUR);
  await app.tick();
  assert.equal(stopped().length, 1);
  // Only a starting point on the first day: nothing to sum up.
  assert.equal(gladys.fake.sceneEvents.filter((e) => e.key === TRIGGER.DAILY_SUMMARY).length, 0);
});

test('a unit typed after the index wins over the unit field', async () => {
  const { gladys, clock } = await createWorld();
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '1000 kWh' });
  clock.advance(HOUR);
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '1002000 Wh' });
  assert.equal(last(gladys, FEATURE.REVENUE_TODAY), money(2 * RATE));
  const ack = await gladys.fake.action(ACTION.RECORD_INDEX, { index: '12 MWh' });
  assert.equal(ack.success, false);
});

test('switching currency starts the totals again, without waiting for a reading', async () => {
  const { gladys, clock } = await createWorld();
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '100' });
  clock.advance(HOUR);
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '103' });
  assert.ok(last(gladys, FEATURE.REVENUE_TODAY) > 0);
  await gladys.fake.configUpdated({ country: 'gb', custom_rate: '15' });
  assert.equal(last(gladys, FEATURE.REVENUE_TODAY), 0);
  assert.equal(last(gladys, FEATURE.REVENUE_YEAR), 0);
});
