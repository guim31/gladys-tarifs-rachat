// -----------------------------------------------------------------------------
// The integration: registers every SDK handler on a GladysIntegration (or the
// SDK's fake Gladys in the tests), so index.js stays a few lines and the tests
// drive the very same wiring.
//
// Nothing is fetched: the tariff comes from the embedded tables
// (src/tariffs.js), the energy from the readings a scene or the user reports
// (src/meter.js). A one-minute timer starts the days, months and years, fires
// the daily summary and the "readings stopped" scene triggers, and follows the
// yearly rise of the 2026 French rate.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { normalizeConfig, parseDecimal } from './config.js';
import { buildDevice, buildStates, deviceIds } from './device.js';
import { ActionFailure, MESSAGES, PROBLEMS, TEXT } from './i18n.js';
import { createIssueLog } from './issues.js';
import { createMeter } from './meter.js';
import { contractYearKey, resolveTariff } from './tariffs.js';
import { localDate, previousDay } from './time.js';
import { buildWidgetContent, WIDGET, WIDGET_ACTION } from './widget.js';

const logger = createLogger({ name: 'tarifs-rachat' });

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
// A value that does not change (the rate, a revenue on a cloudy week) is sent
// again every 6 hours: without a recent value, Gladys shows "no recent value".
export const HEARTBEAT_MS = 6 * HOUR;
// Without a reading for this long, the scene that feeds the index is broken.
export const STALE_MS = 24 * HOUR;
// The daily summary of a day is fired only on the next day: a container that
// was down for longer skips it rather than sending an old one.
export const TRIGGER = { DAILY_SUMMARY: 'daily_summary', READINGS_STOPPED: 'readings_stopped' };
export const ACTION = {
  RECORD_INDEX: 'record_index',
  SHOW_TARIFF: 'show_tariff',
  RESTART_COUNTING: 'restart_counting',
};
export const SCENE_ACTION = { REPORT_INDEX: 'report_index' };

/**
 * An index typed or sent by a scene, in kWh.
 * @param {unknown} value
 * @param {unknown} unit 'kwh' (default) or 'wh'
 */
export function parseIndex(value, unit) {
  const text = typeof value === 'number' ? String(value) : String(value ?? '').replace(/\s/g, '');
  // A unit typed after the number wins over the unit field: "5000 Wh".
  const suffix = text.match(/^[\d.,]+(kwh|wh)?$/i);
  if (!suffix) {
    return null;
  }
  const number = parseDecimal(text.replace(/k?wh$/i, ''));
  if (number === null) {
    return null;
  }
  const inWh = suffix[1] ? suffix[1].toLowerCase() === 'wh' : unit === 'wh';
  return inWh ? number / 1000 : number;
}

/**
 * @param {object} gladys GladysIntegration instance
 * @param {object} [options] test seams
 * @param {() => number} [options.now]
 * @param {boolean} [options.timers] run the minute timer
 * @param {string} [options.dataDir] where the meter is kept
 * @param {string} [options.timeZone] IANA zone, the process one (TZ) by default
 */
export function createApp(gladys, options = {}) {
  const now = options.now ?? (() => Date.now());
  const timeZone = options.timeZone;
  const meter = createMeter(options.dataDir ?? '/data');
  const issues = createIssueLog(logger);
  const timers = options.timers ?? true;

  let config = normalizeConfig();
  let tariff = null;
  let problem = null;
  let timer = null;
  let stopped = false;
  let lastStatus = null;

  const today = () => localDate(now(), timeZone);

  // The meter is read once, before anything touches it; then every change of
  // the meter (tick, reading, restart) runs one at a time, so two of them
  // never fire the same daily summary or write meter.json together.
  const loaded = meter.load().then(
    (result) => {
      if (result === 'reset') {
        logger.warn('meter.json could not be read: set aside as meter.json.bad, counting restarts');
      }
    },
    (err) => logger.error(`Reading the meter failed (${err.message}), counting restarts`),
  );
  let queue = loaded;
  function exclusive(task) {
    const run = queue.then(task);
    queue = run.catch(() => {});
    return run;
  }
  const deviceCreated = () =>
    (gladys.devices ?? []).some((device) => device.external_id === deviceIds(gladys).device);

  /** Resolve the tariff of today; returns whether the rate changed. */
  function resolve() {
    const result = resolveTariff(config, today());
    const before = tariff ? `${tariff.currency}:${tariff.rate}` : null;
    if (result.ok) {
      tariff = result;
      problem = null;
    } else {
      tariff = null;
      problem = PROBLEMS[result.problem];
    }
    return before !== (tariff ? `${tariff.currency}:${tariff.rate}` : null);
  }

  async function setStatus() {
    const connected = tariff !== null;
    const key = JSON.stringify([connected, problem?.en ?? null]);
    if (key === lastStatus) {
      return;
    }
    try {
      await gladys.setConnectionStatus(connected, connected ? undefined : problem);
      lastStatus = key;
      if (connected) {
        logger.info(
          `Tariff: ${tariff.cents} cents/kWh (${tariff.scheme}${tariff.custom ? ', typed' : ''})`,
        );
      } else {
        logger.warn(`No tariff: ${problem.en}`);
      }
    } catch (err) {
      // Sent again on the next tick.
      logger.debug(`Connection status not sent (${err.message})`);
    }
  }

  /** Nudge the open dashboards; dropped silently while disconnected. */
  function refreshWidget() {
    try {
      gladys.requestWidgetRefresh(WIDGET.FEED_IN);
    } catch (err) {
      logger.debug(`Widget refresh not sent (${err.message})`);
    }
  }

  async function publishStates() {
    if (!deviceCreated() || gladys.connected === false) {
      return;
    }
    try {
      const { count } = await gladys.publishChangedStates(
        buildStates(gladys, tariff, meter.state),
        {
          heartbeat: HEARTBEAT_MS,
        },
      );
      if (count > 0) {
        logger.debug(`${count} state(s) published`);
      }
      issues.ok('states', 'States accepted by Gladys again');
    } catch (err) {
      issues.fail('states', `Publishing the states failed (${err.message})`);
    }
  }

  async function save() {
    try {
      await meter.save();
      issues.ok('save', 'The meter is saved in /data again');
    } catch (err) {
      issues.fail('save', `Saving the meter in /data failed (${err.message})`);
    }
  }

  async function fireEvent(key, data) {
    try {
      await gladys.publishSceneEvent(key, data);
      issues.ok('scene', 'Scene events accepted by Gladys again');
      return true;
    } catch (err) {
      issues.fail('scene', `Firing the scene event ${key} failed (${err.message})`);
      return false;
    }
  }

  /** One minute: new day, triggers, yearly rise. */
  const tick = () => exclusive(runTick);
  async function runTick() {
    const date = today();
    let changed = meter.rollover(date);
    if (resolve()) {
      changed = true;
    }
    if (tariff && meter.useCurrency(tariff.currency, date)) {
      changed = true;
    }
    await setStatus();
    const state = meter.state;

    if (gladys.connected !== false) {
      const yesterday = state.yesterday;
      if (
        yesterday &&
        yesterday.readings > 0 &&
        yesterday.date === previousDay(date) &&
        state.summary_sent !== yesterday.date
      ) {
        const sent = await fireEvent(TRIGGER.DAILY_SUMMARY, {
          date: yesterday.date,
          energy_kwh: Math.round(yesterday.kwh * 1000) / 1000,
          revenue: Math.round(yesterday.revenue * 100) / 100,
          currency: state.currency ?? (config.country === 'gb' ? 'GBP' : 'EUR'),
        });
        if (sent) {
          state.summary_sent = yesterday.date;
          changed = true;
        }
      }
      const at = state.baseline?.at;
      if (at && !state.stale_notified && now() - at >= STALE_MS) {
        const sent = await fireEvent(TRIGGER.READINGS_STOPPED, {
          hours_since: Math.floor((now() - at) / HOUR),
          last_reading: new Date(at).toISOString(),
        });
        if (sent) {
          logger.info('No injection reading for 24 hours: "readings stopped" fired');
          state.stale_notified = true;
          changed = true;
        }
      }
    }

    if (changed) {
      await save();
      refreshWidget();
    }
    await publishStates();
  }

  function schedule() {
    clearTimeout(timer);
    timer = null;
    if (!timers || stopped) {
      return;
    }
    // 2 s after every minute: a new day is seen within seconds.
    const delay = MINUTE - (now() % MINUTE) + 2000;
    timer = setTimeout(async () => {
      timer = null;
      try {
        await tick();
      } catch (err) {
        logger.error(`Minute tick failed (${err.message})`);
      } finally {
        schedule();
      }
    }, delay);
  }

  /**
   * Count one index reading.
   * @param {unknown} value
   * @param {unknown} unit
   * @returns {Promise<{ result: ReturnType<ReturnType<typeof createMeter>['record']>, message: object }>}
   */
  function recordReading(value, unit) {
    return exclusive(() => runReading(value, unit));
  }
  async function runReading(value, unit) {
    if (value === undefined || value === null || String(value).trim() === '') {
      throw new ActionFailure(TEXT.indexMissing);
    }
    const indexKwh = parseIndex(value, unit);
    if (indexKwh === null) {
      throw new ActionFailure(MESSAGES.indexUnreadable(String(value).slice(0, 40)));
    }
    resolve();
    if (!tariff) {
      throw new ActionFailure(problem);
    }
    const at = now();
    const date = localDate(at, timeZone);
    const result = meter.record({
      indexKwh,
      at,
      date,
      contractYear: contractYearKey(config.contract_start, date),
      tariff,
      maxKw: config.peak_power,
    });
    if (result.status === 'implausible') {
      throw new ActionFailure(MESSAGES.implausible(result));
    }
    await save();
    await publishStates();
    refreshWidget();
    const message =
      result.status === 'baseline'
        ? MESSAGES.baseline(indexKwh)
        : result.status === 'restart'
          ? MESSAGES.restart(indexKwh)
          : MESSAGES.counted({
              kwh: result.kwh,
              revenue: result.revenue,
              today: meter.state.day.revenue,
              currency: tariff.currency,
            });
    return { result, message };
  }

  async function publishDevice() {
    await gladys.publishDiscoveredDevices([buildDevice(gladys, config)]);
  }

  // --- Handlers ---------------------------------------------------------------

  gladys.onScanRequest(async () => {
    logger.debug('onScanRequest -> publishing the device');
    await publishDevice();
  });

  // The device was just added: the SDK forgot what it had published (Gladys
  // drops the states of a feature that did not exist yet), send it all now.
  const onDeviceChange = async () => {
    await publishStates();
    refreshWidget();
  };
  gladys.onDeviceCreated(onDeviceChange);
  gladys.onDeviceUpdated(onDeviceChange);
  gladys.onDeviceDeleted(async () => refreshWidget());

  gladys.onAction(ACTION.RECORD_INDEX, async (fields = {}) => {
    const { result, message } = await recordReading(fields.index, fields.unit);
    logger.info(`Action record_index <- reading ${result.status}`);
    return message;
  });

  gladys.onAction(ACTION.SHOW_TARIFF, async () => {
    resolve();
    if (!tariff) {
      throw new ActionFailure(problem);
    }
    return MESSAGES.tariff(tariff);
  });

  gladys.onAction(ACTION.RESTART_COUNTING, async () => {
    logger.info('Action restart_counting <- the next reading is the new starting point');
    await exclusive(async () => {
      meter.restart();
      await save();
    });
    refreshWidget();
    return TEXT.restarted;
  });

  gladys.onSceneAction(SCENE_ACTION.REPORT_INDEX, async (fields = {}) => {
    const { result } = await recordReading(fields.index, fields.unit);
    logger.debug(`Scene reading ${result.status}: +${result.kwh} kWh`);
    return {
      energy_kwh: Math.round(result.kwh * 1000) / 1000,
      revenue: Math.round(result.revenue * 10000) / 10000,
    };
  });

  gladys.onWidgetGet(WIDGET.FEED_IN, async ({ language, settings }) => {
    await loaded;
    meter.rollover(today());
    return buildWidgetContent({
      tariff,
      problem,
      meter: meter.state,
      config,
      language,
      settings,
      timeZone,
    });
  });

  gladys.onWidgetAction(WIDGET.FEED_IN, async (actionKey, _params, { values } = {}) => {
    if (actionKey !== WIDGET_ACTION.RECORD) {
      return undefined;
    }
    const { result, message } = await recordReading(values?.index, 'kwh');
    logger.info(`Widget reading ${result.status}`);
    return message;
  });

  gladys.onConfigUpdated(async (newConfig) => {
    logger.info('Configuration updated');
    config = normalizeConfig(newConfig);
    resolve();
    gladys.forgetPublishedStates();
    // The currency may change the units ("Update" in the Discovery tab).
    await publishDevice();
    await tick();
    refreshWidget();
  });

  gladys.on('connected', async () => {
    try {
      // Whatever was shown before the connection dropped, say it again.
      lastStatus = null;
      config = normalizeConfig(await gladys.getConfig());
      await loaded;
      resolve();
      await publishDevice();
      stopped = false;
      schedule();
      await tick();
      // The nudges sent while the socket was down were dropped.
      refreshWidget();
    } catch (err) {
      logger.error(`Post-connection initialization failed (${err.message})`);
      await gladys.setConnectionStatus(false, TEXT.initFailed).catch(() => {});
    }
  });

  return {
    meter,
    tick,
    recordReading,
    get config() {
      return config;
    },
    get tariff() {
      return tariff;
    },
    stop() {
      stopped = true;
      clearTimeout(timer);
      timer = null;
    },
  };
}
