// -----------------------------------------------------------------------------
// Quiet logs: nothing at info for a normal day (readings sent by a scene every
// hour, the minute timer, midnight), one line per user action, a repeated
// failure written once, and nothing secret in them.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ACTION, SCENE_ACTION } from '../src/app.js';
import { createWorld, FR_CONFIG } from './helpers/world.js';

/** Capture what the SDK logger writes (console.log / console.error). */
function captureLogs(t, level = 'info') {
  const previous = process.env.LOG_LEVEL;
  process.env.LOG_LEVEL = level;
  const lines = [];
  const record = (...args) => lines.push(args.map(String).join(' '));
  t.mock.method(console, 'log', record);
  t.mock.method(console, 'error', record);
  t.after(() => {
    process.env.LOG_LEVEL = previous;
  });
  return lines;
}

const MINUTE = 60 * 1000;

test('a day of readings and minute ticks writes nothing at info', async (t) => {
  const world = await createWorld({ at: '2026-05-15T08:00:00Z' });
  await world.gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '1000' });
  const lines = captureLogs(t);
  for (let i = 1; i <= 24 * 60; i += 1) {
    world.clock.advance(MINUTE);
    await world.app.tick();
    if (i % 60 === 0) {
      const ack = await world.gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, {
        index: String(1000 + i / 60),
      });
      assert.equal(ack.success, true);
    }
  }
  await world.gladys.fake.widgetGet('feed_in');
  assert.ok(world.gladys.fake.sceneEvents.length > 0, 'the daily summary fired');
  assert.deepEqual(lines, []);
});

test('the startup says which tariff applies, once', async (t) => {
  const lines = captureLogs(t);
  await createWorld();
  assert.equal(lines.length, 1, lines.join('\n'));
  assert.match(lines[0], /\[INFO\] \[tarifs-rachat\] Tariff: 13.01 cents\/kWh \(fr-s21\)/);
});

test('a user action is one info line', async (t) => {
  const world = await createWorld();
  const lines = captureLogs(t);
  await world.gladys.fake.action(ACTION.RECORD_INDEX, { index: '5' });
  await world.gladys.fake.action(ACTION.RESTART_COUNTING);
  assert.equal(lines.length, 2, lines.join('\n'));
});

test('a failing save is one warning, its recovery one info line', async (t) => {
  const world = await createWorld();
  const lines = captureLogs(t);
  const save = world.app.meter.save;
  world.app.meter.save = async () => {
    throw new Error('EROFS: read-only file system');
  };
  for (let i = 0; i < 5; i += 1) {
    await world.gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: String(10 + i) });
  }
  world.app.meter.save = save;
  world.clock.advance(3600 * 1000);
  await world.gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '20' });
  assert.equal(lines.length, 2, lines.join('\n'));
  assert.match(lines[0], /\[WARN\].*Saving the meter in \/data failed/);
  assert.match(lines[1], /\[INFO\].*saved in \/data again/);
});

test('nothing secret in the logs, even in debug', async (t) => {
  const lines = captureLogs(t, 'debug');
  const world = await createWorld({ config: { ...FR_CONFIG } });
  await world.gladys.fake.action(ACTION.RECORD_INDEX, { index: '5' });
  await world.gladys.fake.configUpdated({ country: 'fr' });
  assert.ok(lines.length > 2);
  assert.doesNotMatch(lines.join('\n'), /fake-integration-token/);
});
