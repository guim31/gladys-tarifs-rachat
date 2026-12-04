// -----------------------------------------------------------------------------
// A complete test world: the SDK's fake Gladys, a settable clock, a fixed time
// zone and a temporary /data, with the integration wired on top through
// createApp — the very wiring index.js uses.
// -----------------------------------------------------------------------------

import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { createApp } from '../../src/app.js';
import { buildDevice, deviceIds } from '../../src/device.js';
import { normalizeConfig } from '../../src/config.js';

// The integration logs its lifecycle; keep the test output readable
// (LOG_LEVEL is read on every log call). LOG_LEVEL=debug npm test shows them.
process.env.LOG_LEVEL ??= 'silent';

export const TIME_ZONE = 'Europe/Paris';

/** 15 May 2026, 12:00 in Paris (CEST, UTC+2). */
export const NOON = '2026-05-15T10:00:00Z';

/** A French surplus installation of 6 kWc, requested in the 2nd quarter of 2024. */
export const FR_CONFIG = {
  country: 'fr',
  sale_type: 'surplus',
  peak_power: '6',
  request_date: '15/05/2024',
  language: 'fr',
};

/** A clock the test moves by hand. */
export function createClock(iso = NOON) {
  let current = new Date(iso).getTime();
  return {
    now: () => current,
    set(next) {
      current = new Date(next).getTime();
    },
    advance(ms) {
      current += ms;
    },
  };
}

/**
 * @param {object} [options]
 * @param {object} [options.config] raw integration config
 * @param {boolean} [options.created] the user already added the device
 * @param {string} [options.at] the clock, ISO
 * @param {boolean} [options.connect]
 * @param {string} [options.dataDir]
 */
export async function createWorld({
  config = FR_CONFIG,
  created = true,
  at = NOON,
  connect = true,
  dataDir = mkdtempSync(join(tmpdir(), 'gladys-tarifs-rachat-')),
} = {}) {
  const clock = createClock(at);
  const gladys = createFakeGladys({ config });
  const app = createApp(gladys, { now: clock.now, timers: false, dataDir, timeZone: TIME_ZONE });
  const world = { gladys, clock, app, dataDir };
  if (created) {
    // The device as the user added it, before the integration connects.
    gladys.fake.devices = [buildDevice(gladys, normalizeConfig(config))];
  }
  if (connect) {
    await gladys.connect();
  }
  return world;
}

/** External id of a feature of the device. */
export const featureId = (gladys, key) => deviceIds(gladys).feature(key);

/** The last state of a feature. */
export function last(gladys, key) {
  return gladys.fake.lastState(featureId(gladys, key));
}

export const HOUR = 3600 * 1000;
