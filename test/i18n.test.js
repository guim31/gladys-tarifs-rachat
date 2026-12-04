// -----------------------------------------------------------------------------
// Every text Gladys shows exists in the four languages of its interface
// (English, French, German, Spanish): the manifest, the message tables of the
// code, the feature names and the documentation. German says "du", never the
// polite "Sie"; Spanish says "usted".
// -----------------------------------------------------------------------------

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { LANGUAGES } from '../src/config.js';
import { featureNames, MESSAGES, PROBLEMS, TEXT } from '../src/i18n.js';
import { normalizeConfig } from '../src/config.js';
import { resolveTariff } from '../src/tariffs.js';
import { buildWidgetContent } from '../src/widget.js';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const manifest = JSON.parse(await read('../gladys-assistant-integration.json'));

const LANGS = ['en', 'fr', 'de', 'es'];
const POLITE_GERMAN = /(?<!\p{L})(Sie|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres)(?!\p{L})/u;

// Upper bounds, in characters: what the Gladys interface shows without cutting.
const MAX = {
  catalog: 100,
  widgetLabel: 30,
  label: 60,
  placeholder: 60,
  description: 300,
  sectionDescription: 1000,
  message: 200,
  short: 24,
  caption: 80,
  featureName: 40,
};

const sorted = (keys) => [...keys].sort();

/** Checks one multi-language object; returns its problems. */
function problems(value, path, max) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return [`${path} must be a multi-language object`];
  }
  const found = [];
  if (JSON.stringify(sorted(Object.keys(value))) !== JSON.stringify(sorted(LANGS))) {
    found.push(`${path} has [${Object.keys(value)}], expected exactly [${LANGS}]`);
  }
  for (const [lang, text] of Object.entries(value)) {
    found.push(...textProblems(text, `${path}.${lang}`, lang, max));
  }
  return found;
}

function textProblems(text, path, lang, max) {
  if (typeof text !== 'string' || text.trim() === '') {
    return [`${path} is empty`];
  }
  const found = [];
  if (text.length > max) {
    found.push(`${path} has ${text.length} characters (${max} at most)`);
  }
  if (lang === 'de' && POLITE_GERMAN.test(text)) {
    found.push(`${path} uses the polite form: "${text}"`);
  }
  return found;
}

/** Every multi-language object of the manifest, with its length limit. */
function manifestTexts(root) {
  const texts = [];
  const walk = (value, path, key, parent) => {
    if (Array.isArray(value)) {
      value.forEach((item, index) => walk(item, `${path}[${index}]`, key, parent));
      return;
    }
    if (!value || typeof value !== 'object') {
      return;
    }
    const isText =
      ['label', 'description', 'placeholder'].includes(key) ||
      Object.keys(value).some((child) => LANGS.includes(child));
    if (isText) {
      let max = MAX[key] ?? MAX.label;
      if (path === 'manifest.description' || /^manifest\.widgets\[\d+\]\.description$/.test(path)) {
        max = MAX.catalog;
      } else if (/^manifest\.widgets\[\d+\]\.label$/.test(path)) {
        max = MAX.widgetLabel;
      } else if (key === 'description' && parent?.type === 'section') {
        max = MAX.sectionDescription;
      }
      texts.push({ path, value, max });
      return;
    }
    for (const [child, item] of Object.entries(value)) {
      walk(item, `${path}.${child}`, child, value);
    }
  };
  walk(root, 'manifest', null, null);
  return texts;
}

test('the configuration offers the four languages', () => {
  assert.deepEqual(LANGUAGES, LANGS);
});

test('every text of the manifest is in English, French, German and Spanish', () => {
  const texts = manifestTexts(manifest);
  assert.ok(texts.length >= 50, `only ${texts.length} texts found in the manifest`);
  const found = texts.flatMap(({ path, value, max }) => problems(value, path, max));
  assert.deepEqual(found, []);
});

test('the name is the same in every language', () => {
  assert.equal(typeof manifest.name, 'string');
  assert.ok(manifest.name.length >= 3 && manifest.name.length <= 30);
});

test('the fixed texts and the problems of the code have the four languages', () => {
  const longTexts = new Set(['noTariff', 'initFailed', 'indexMissing', 'restarted']);
  const found = [
    ...Object.entries(TEXT).flatMap(([key, value]) =>
      problems(value, `TEXT.${key}`, longTexts.has(key) ? MAX.message : MAX.short),
    ),
    ...Object.entries(PROBLEMS).flatMap(([key, value]) =>
      problems(value, `PROBLEMS.${key}`, MAX.message),
    ),
  ];
  assert.deepEqual(found, []);
});

// A toast or an action result: ≤ 200 per line, five lines at most.
const MESSAGES_MAX = 5 * MAX.message;

test('the messages built from values have the four languages', () => {
  const fr = normalizeConfig({ peak_power: '6', request_date: '2024-05-15', custom_rate: '14' });
  const de = normalizeConfig({ country: 'de', peak_power: '15', request_date: '2026-03-01' });
  const gb = normalizeConfig({ country: 'gb', custom_rate: '15' });
  const found = [
    ...problems(MESSAGES.indexUnreadable('abc'), 'MESSAGES.indexUnreadable', MAX.message),
    ...problems(MESSAGES.baseline(1234.5), 'MESSAGES.baseline', MAX.message),
    ...problems(MESSAGES.restart(12), 'MESSAGES.restart', MAX.message),
    ...problems(
      MESSAGES.counted({ kwh: 3.5, revenue: 0.45, today: 1.2, currency: 'EUR' }),
      'MESSAGES.counted',
      MAX.message,
    ),
    ...problems(MESSAGES.implausible({ kwh: 1000, hours: 1 }), 'MESSAGES.implausible', MAX.message),
  ];
  for (const [name, config] of Object.entries({ fr, de, gb })) {
    const tariff = resolveTariff(config, '2026-05-15');
    assert.equal(tariff.ok, true, name);
    found.push(...problems(MESSAGES.tariff(tariff), `MESSAGES.tariff(${name})`, MESSAGES_MAX));
  }
  assert.deepEqual(found, []);
});

test('the widget texts fit the core limits in every language', () => {
  const config = normalizeConfig({ peak_power: '6', request_date: '2024-05-15' });
  const tariff = resolveTariff(config, '2026-05-15');
  const meter = {
    currency: 'EUR',
    baseline: { index_kwh: 10, at: Date.UTC(2026, 4, 15, 10) },
    day: { kwh: 1234.56, revenue: 160.6 },
    month: { kwh: 1234.56, revenue: 160.6 },
    year: { kwh: 9999.9, revenue: 1300.99 },
    contract_year: { kwh: 99999 },
  };
  for (const language of LANGS) {
    const content = buildWidgetContent({ tariff, problem: null, meter, config, language });
    for (const c of content.components) {
      if (c.type === 'value') {
        assert.ok(c.label.length <= 24 && c.unit.length <= 6, `${language} ${c.label}`);
      }
      if (c.type === 'status') {
        for (const item of c.items) {
          assert.ok(item.label.length <= 40 && String(item.value).length <= 40, item.label);
        }
      }
      if (c.type === 'button') {
        assert.ok(c.label.length <= 24, c.label);
      }
      if (c.type === 'text') {
        assert.ok(c.text.length <= 80, c.text);
      }
    }
  }
});

test('the feature names exist in every language, with the same keys', () => {
  const found = [];
  const reference = Object.keys(featureNames('en', '€')).sort();
  for (const lang of LANGS) {
    for (const symbol of ['€', '£']) {
      const names = featureNames(lang, symbol);
      assert.deepEqual(Object.keys(names).sort(), reference, lang);
      for (const [key, name] of Object.entries(names)) {
        found.push(...textProblems(name, `NAMES.${lang}.${key}`, lang, MAX.featureName));
      }
      assert.equal(new Set(Object.values(names)).size, reference.length);
    }
  }
  assert.deepEqual(found, []);
});

/** The heading outline of a Markdown document: one "#" string per heading. */
const outline = (doc) =>
  doc
    .replace(/```[\s\S]*?```/g, '')
    .split('\n')
    .filter((line) => /^#{1,4} /.test(line))
    .map((line) => line.match(/^#+/)[0]);

test('the four docs have the same sections', async () => {
  const docs = Object.fromEntries(
    await Promise.all(LANGS.map(async (lang) => [lang, await read(`../docs/${lang}.md`)])),
  );
  const reference = outline(docs.en);
  assert.ok(reference.filter((h) => h === '##').length >= 8, 'presentation to limits');
  for (const lang of LANGS) {
    assert.deepEqual(outline(docs[lang]), reference, `docs/${lang}.md`);
    assert.ok(docs[lang].length >= 300);
  }
  // The German doc says "du" too.
  const polite = docs.de.split('\n').filter((line) => POLITE_GERMAN.test(line));
  assert.deepEqual(polite, []);
});

test('the guard catches a missing language, an empty text and the polite German form', () => {
  assert.equal(problems({ en: 'Price', fr: 'Prix', de: 'Preis' }, 'x', 60).length, 1);
  assert.equal(problems({ en: 'Price', fr: 'Prix', de: '', es: 'Precio' }, 'x', 60).length, 1);
  assert.equal(problems({ en: 'a', fr: 'a', de: 'a', es: 'a', it: 'a' }, 'x', 60).length, 1);
  assert.equal(problems({ en: 'a', fr: 'a', de: 'a'.repeat(61), es: 'a' }, 'x', 60).length, 1);
  for (const polite of ['Wählen Sie', 'Ihr Gerät', 'Ihre IP', 'mit Ihrem', 'Ihren', 'Ihrer']) {
    assert.equal(problems({ en: 'a', fr: 'a', de: polite, es: 'a' }, 'x', 60).length, 1, polite);
  }
  assert.deepEqual(
    problems({ en: 'a', fr: 'a', de: 'Siebenschläfer, ihre', es: 'a' }, 'x', 60),
    [],
  );
  const forgotten = structuredClone(manifest);
  delete forgotten.scene_triggers[0].variables[0].label.de;
  const found = manifestTexts(forgotten).flatMap(({ path, value, max }) =>
    problems(value, path, max),
  );
  assert.deepEqual(found, [
    'manifest.scene_triggers[0].variables[0].label has [en,fr,es], expected exactly [en,fr,de,es]',
  ]);
  assert.deepEqual(outline('# A\n## B\n```\n## not a heading\n```\n### C'), ['#', '##', '###']);
});
