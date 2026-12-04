// -----------------------------------------------------------------------------
// Consistency checks between `gladys-assistant-integration.json` and the code.
// The manifest is validated by the store indexer, but nothing there can know
// which handlers the code actually registers — these tests keep both in sync.
// -----------------------------------------------------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { ACTION, SCENE_ACTION, TRIGGER } from '../src/app.js';
import { COUNTRIES, DEFAULT_CONFIG, LANGUAGES, SALE_TYPES } from '../src/config.js';
import { WIDGET } from '../src/widget.js';
import { createWorld, HOUR } from './helpers/world.js';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const manifest = JSON.parse(await read('../gladys-assistant-integration.json'));
const pkg = JSON.parse(await read('../package.json'));

const keysOf = (list) => (list ?? []).map((entry) => entry.key);

// Minimum version of the manifest `gladys_version` range, e.g. [5, 1, 0].
function minGladysVersion() {
  const match = manifest.gladys_version.match(/>=\s*(\d+)\.(\d+)\.(\d+)/);
  assert.ok(match, 'gladys_version must declare a minimum version');
  return match.slice(1).map(Number);
}

function isAtLeast(version, required) {
  for (let i = 0; i < required.length; i += 1) {
    if (version[i] !== required[i]) {
      return version[i] > required[i];
    }
  }
  return true;
}

test('the identity of the integration', () => {
  assert.equal(manifest.type, 'device');
  assert.deepEqual(manifest.categories, ['energy']);
  // Embedded tables, nothing fetched.
  assert.deepEqual(manifest.transports, ['local']);
  assert.equal(manifest.docker_image, `ghcr.io/guim31/gladys-tarifs-rachat:${manifest.version}`);
  assert.equal(
    manifest.cover_image,
    'https://raw.githubusercontent.com/guim31/gladys-tarifs-rachat/main/cover.png',
  );
});

test('countries and widget forms require Gladys 5.3.0', () => {
  assert.deepEqual(manifest.countries, ['FR', 'DE', 'GB']);
  // countries: 5.3.0; the widget button opening a form: 5.2.0; widgets, scenes: 5.1.0.
  assert.ok(isAtLeast(minGladysVersion(), [5, 3, 0]), manifest.gladys_version);
  assert.match(pkg.dependencies['@gladysassistant/integration-sdk'], /^\^0\.16\./);
});

test('the manifest version is the package version, and the image is tagged with it', () => {
  assert.equal(manifest.version, pkg.version, 'manifest version must match package.json');
  assert.ok(manifest.docker_image.endsWith(`:${manifest.version}`));
});

test('config_schema defaults are DEFAULT_CONFIG, and every config key is declared', () => {
  const fields = manifest.config_schema.filter((f) => f.type !== 'section');
  assert.deepEqual(keysOf(fields).sort(), Object.keys(DEFAULT_CONFIG).sort());
  for (const field of fields) {
    assert.equal(field.default, DEFAULT_CONFIG[field.key], `default of ${field.key}`);
    assert.notEqual(field.type, 'secret');
    // Decimal values are typed: the number input refuses them on the published cores.
    assert.notEqual(field.type, 'number', field.key);
  }
  const options = (key) => fields.find((f) => f.key === key).options.map((o) => o.value);
  assert.deepEqual(options('language'), LANGUAGES);
  assert.deepEqual(options('country'), COUNTRIES);
  assert.deepEqual(options('sale_type'), SALE_TYPES);
  assert.equal(DEFAULT_CONFIG.language, 'fr');
});

test('section fields are purely presentational', () => {
  const sections = manifest.config_schema.filter((f) => f.type === 'section');
  assert.ok(sections.length > 0);
  for (const section of sections) {
    assert.equal(section.required, undefined);
    assert.equal(section.default, undefined);
    for (const link of section.links ?? []) {
      assert.match(link.url, /^https:\/\//);
    }
  }
  assert.match(sections[0].description.en, /Not affiliated with EDF/);
});

test('the catalog description holds 10 to 100 characters per language', () => {
  for (const [lang, text] of Object.entries(manifest.description)) {
    assert.ok(text.length >= 10 && text.length <= 100, `description.${lang}: ${text.length}`);
  }
});

test('every manifest action has a handler, and no required field relies on a default', async () => {
  assert.deepEqual(keysOf(manifest.actions).sort(), Object.values(ACTION).sort());
  for (const action of manifest.actions) {
    for (const field of action.fields ?? []) {
      // An action applies no default on the published cores (Gladys#3155).
      assert.ok(!(field.required && field.default !== undefined), `${action.key}.${field.key}`);
      assert.notEqual(field.type, 'secret');
    }
  }
  const { gladys } = await createWorld();
  for (const key of [ACTION.SHOW_TARIFF, ACTION.RESTART_COUNTING]) {
    const ack = await gladys.fake.action(key);
    assert.equal(ack.success, true, `action ${key}`);
  }
  const ack = await gladys.fake.action(ACTION.RECORD_INDEX, { index: '1' });
  assert.equal(ack.success, true);
});

test('the declared scene action is the one the code serves, with its outputs', async () => {
  assert.deepEqual(keysOf(manifest.scene_actions), Object.values(SCENE_ACTION));
  const declared = manifest.scene_actions[0];
  // The index arrives as a scene variable: only string fields accept them.
  assert.equal(declared.fields.find((f) => f.key === 'index').type, 'string');
  const { gladys, clock } = await createWorld();
  await gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '10' });
  clock.advance(HOUR);
  const ack = await gladys.fake.sceneAction(SCENE_ACTION.REPORT_INDEX, { index: '11' });
  assert.equal(ack.success, true);
  const outputs = ack.data.outputs ?? ack.data;
  assert.deepEqual(Object.keys(outputs).sort(), keysOf(declared.outputs).sort());
  for (const output of declared.outputs) {
    assert.equal(typeof outputs[output.key], output.type);
  }
});

test('the declared widget is the one the code serves, with its settings', async () => {
  assert.deepEqual(keysOf(manifest.widgets), Object.values(WIDGET));
  assert.deepEqual(keysOf(manifest.widgets[0].settings), ['show_energy', 'show_button']);
  const { gladys } = await createWorld();
  const ack = await gladys.fake.widgetGet(WIDGET.FEED_IN);
  assert.equal(ack.success, true);
});

test('the scene events carry exactly the declared variables', async () => {
  assert.deepEqual(keysOf(manifest.scene_triggers).sort(), Object.values(TRIGGER).sort());
  const { gladys, clock, app } = await createWorld({ at: '2026-05-15T20:00:00Z' });
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '1' });
  clock.advance(HOUR);
  await gladys.fake.action(ACTION.RECORD_INDEX, { index: '2' });
  clock.advance(24 * HOUR);
  await app.tick();
  const events = gladys.fake.sceneEvents;
  assert.deepEqual(events.map((e) => e.key).sort(), Object.values(TRIGGER).sort());
  for (const event of events) {
    const trigger = manifest.scene_triggers.find((t) => t.key === event.key);
    const declared = [...keysOf(trigger.fields), ...keysOf(trigger.variables)];
    assert.deepEqual(Object.keys(event.data).sort(), [...new Set(declared)].sort());
    for (const variable of trigger.variables) {
      assert.equal(typeof event.data[variable.key], variable.type, variable.key);
    }
  }
});

test('the documentation exists in the four languages', async () => {
  for (const lang of ['en', 'fr', 'de', 'es']) {
    const doc = await read(`../docs/${lang}.md`);
    assert.ok(doc.length >= 300, `docs/${lang}.md`);
    assert.match(doc, /cre\.fr/);
  }
});
