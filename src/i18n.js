// -----------------------------------------------------------------------------
// Every text the integration shows to the user, in the four languages of the
// Gladys interface (en, fr, de, es). German says "du", Spanish says "usted",
// like the rest of guim31's integrations.
//
//   - NAMES    : the feature names, frozen when the user adds the device, in
//                the language of the configuration;
//   - PROBLEMS : why no rate applies (connection status, action errors);
//   - TEXT     : the fixed texts (widget);
//   - MESSAGES : the texts built from values.
//
// test/i18n.test.js checks that every entry carries exactly the four
// languages.
// -----------------------------------------------------------------------------

/** Feature names, by language then feature key (≤ 40 characters). */
export function featureNames(language, symbol) {
  const names = {
    en: {
      rate: `Feed-in tariff (${symbol}/kWh)`,
      revenue_today: `Feed-in revenue today (${symbol})`,
      revenue_month: `Feed-in revenue this month (${symbol})`,
      revenue_year: `Feed-in revenue this year (${symbol})`,
    },
    fr: {
      rate: `Tarif de rachat (${symbol}/kWh)`,
      revenue_today: `Revenu du rachat du jour (${symbol})`,
      revenue_month: `Revenu du rachat du mois (${symbol})`,
      revenue_year: `Revenu du rachat de l'année (${symbol})`,
    },
    de: {
      rate: `Einspeisevergütung (${symbol}/kWh)`,
      revenue_today: `Einspeiseerlös heute (${symbol})`,
      revenue_month: `Einspeiseerlös diesen Monat (${symbol})`,
      revenue_year: `Einspeiseerlös dieses Jahr (${symbol})`,
    },
    es: {
      rate: `Tarifa de vertido (${symbol}/kWh)`,
      revenue_today: `Ingresos por vertido hoy (${symbol})`,
      revenue_month: `Ingresos por vertido del mes (${symbol})`,
      revenue_year: `Ingresos por vertido del año (${symbol})`,
    },
  };
  return names[language] ?? names.en;
}

/** Why no rate applies: shown as the connection status and in the actions. */
export const PROBLEMS = {
  powerMissing: {
    en: 'Enter the peak power of the installation in the configuration.',
    fr: "Saisissez la puissance crête de l'installation dans la configuration.",
    de: 'Gib die Spitzenleistung der Anlage in der Konfiguration ein.',
    es: 'Indique la potencia pico de la instalación en la configuración.',
  },
  powerUnreadable: {
    en: 'The peak power is not a number: type it in kWp, for instance 6 or 6.3.',
    fr: "La puissance crête n'est pas un nombre : saisissez-la en kWc, par exemple 6 ou 6,3.",
    de: 'Die Spitzenleistung ist keine Zahl: Gib sie in kWp ein, zum Beispiel 6 oder 6,3.',
    es: 'La potencia pico no es un número: indíquela en kWp, por ejemplo 6 o 6,3.',
  },
  dateMissing: {
    en: 'Enter the date that fixes the tariff (France: complete connection request; Germany: commissioning).',
    fr: 'Saisissez la date qui fixe le tarif (France : demande complète de raccordement ; Allemagne : mise en service).',
    de: 'Gib das Datum ein, das die Vergütung festlegt (Frankreich: vollständiger Netzanschlussantrag; Deutschland: Inbetriebnahme).',
    es: 'Indique la fecha que fija la tarifa (Francia: solicitud completa de conexión; Alemania: puesta en marcha).',
  },
  dateUnreadable: {
    en: 'The tariff date cannot be read: type it as 2024-05-15 or 15/05/2024.',
    fr: 'La date du tarif est illisible : saisissez-la sous la forme 15/05/2024 ou 2024-05-15.',
    de: 'Das Datum der Vergütung ist unlesbar: Gib es als 15.05.2024 oder 2024-05-15 ein.',
    es: 'La fecha de la tarifa no se puede leer: indíquela como 15/05/2024 o 2024-05-15.',
  },
  contractStartUnreadable: {
    en: 'The contract start date cannot be read: type it as 2024-05-15 or 15/05/2024, or leave it empty.',
    fr: 'La date de début du contrat est illisible : saisissez-la sous la forme 15/05/2024, ou laissez-la vide.',
    de: 'Das Vertragsbeginn-Datum ist unlesbar: Gib es als 15.05.2024 ein oder lass das Feld leer.',
    es: 'La fecha de inicio del contrato no se puede leer: indíquela como 15/05/2024 o déjela vacía.',
  },
  customRateUnreadable: {
    en: 'The contract rate is not a number: type it in cents per kWh, for instance 12.69.',
    fr: "Le tarif du contrat n'est pas un nombre : saisissez-le en centimes par kWh, par exemple 12,69.",
    de: 'Der Vertragstarif ist keine Zahl: Gib ihn in Cent pro kWh ein, zum Beispiel 7,78.',
    es: 'La tarifa del contrato no es un número: indíquela en céntimos por kWh, por ejemplo 12,69.',
  },
  segRateMissing: {
    en: 'Smart Export Guarantee rates depend on the supplier: enter yours in pence per kWh.',
    fr: 'Au Royaume-Uni, le tarif SEG dépend du fournisseur : saisissez le vôtre en pence par kWh.',
    de: 'Im Vereinigten Königreich hängt der SEG-Tarif vom Versorger ab: Gib deinen in Pence pro kWh ein.',
    es: 'En el Reino Unido la tarifa SEG depende del proveedor: indique la suya en peniques por kWh.',
  },
  frOver100: {
    en: 'Above 100 kWp, French installations are paid through tenders: enter your contract rate.',
    fr: "Au-delà de 100 kWc, la rémunération passe par appel d'offres : saisissez le tarif de votre contrat.",
    de: 'Über 100 kWp werden französische Anlagen per Ausschreibung vergütet: Gib deinen Vertragstarif ein.',
    es: 'Por encima de 100 kWp, en Francia la remuneración se fija por licitación: indique la tarifa de su contrato.',
  },
  frBeforeS21: {
    en: 'Requests before 9 October 2021 fall under an older arrêté: enter your contract rate.',
    fr: "Une demande antérieure au 9 octobre 2021 relève d'un ancien arrêté : saisissez le tarif de votre contrat.",
    de: 'Anträge vor dem 9. Oktober 2021 fallen unter eine ältere Verordnung: Gib deinen Vertragstarif ein.',
    es: 'Una solicitud anterior al 9 de octubre de 2021 depende de un decreto anterior: indique la tarifa de su contrato.',
  },
  frTotalUpTo9: {
    en: 'Total sale up to 9 kWp is no longer supported since 28 March 2025: choose surplus sale.',
    fr: "La vente totale jusqu'à 9 kWc n'est plus soutenue depuis le 28 mars 2025 : choisissez la vente du surplus.",
    de: 'Volleinspeisung bis 9 kWp wird in Frankreich seit dem 28. März 2025 nicht mehr vergütet: Wähle Überschusseinspeisung.',
    es: 'La venta total hasta 9 kWp ya no se apoya desde el 28 de marzo de 2025: elija la venta de excedentes.',
  },
  deOver100: {
    en: 'Above 100 kW, German systems sell through direct marketing: enter your contract rate.',
    fr: 'Au-delà de 100 kW, les installations allemandes vendent en commercialisation directe : saisissez votre tarif.',
    de: 'Über 100 kW gilt die Direktvermarktung: Gib deinen Vertragstarif ein.',
    es: 'Por encima de 100 kW, en Alemania se vende por comercialización directa: indique la tarifa de su contrato.',
  },
  deOutOfTables: {
    en: 'The embedded EEG tables cover commissioning from 2023 to 2026: enter your contract rate.',
    fr: 'Les tables EEG embarquées couvrent les mises en service de 2023 à 2026 : saisissez le tarif de votre contrat.',
    de: 'Die eingebauten EEG-Tabellen decken Inbetriebnahmen von 2023 bis 2026 ab: Gib deinen Vertragstarif ein.',
    es: 'Las tablas EEG incluidas cubren las puestas en marcha de 2023 a 2026: indique la tarifa de su contrato.',
  },
};

/** Fixed texts. */
export const TEXT = {
  // Widget (tile labels ≤ 24, captions ≤ 80)
  rate: { en: 'Tariff', fr: 'Tarif', de: 'Vergütung', es: 'Tarifa' },
  today: { en: 'Today', fr: "Aujourd'hui", de: 'Heute', es: 'Hoy' },
  month: { en: 'This month', fr: 'Ce mois-ci', de: 'Diesen Monat', es: 'Este mes' },
  year: { en: 'This year', fr: 'Cette année', de: 'Dieses Jahr', es: 'Este año' },
  injectedToday: {
    en: 'Injected today',
    fr: "Injecté aujourd'hui",
    de: 'Heute eingespeist',
    es: 'Vertido hoy',
  },
  injectedMonth: {
    en: 'Injected this month',
    fr: 'Injecté ce mois-ci',
    de: 'Diesen Monat eingespeist',
    es: 'Vertido este mes',
  },
  injectedYear: {
    en: 'Injected this year',
    fr: 'Injecté cette année',
    de: 'Dieses Jahr eingespeist',
    es: 'Vertido este año',
  },
  lastReading: {
    en: 'Last reading',
    fr: 'Dernier relevé',
    de: 'Letzter Zählerstand',
    es: 'Última lectura',
  },
  never: { en: 'none yet', fr: 'aucun', de: 'noch keiner', es: 'ninguna' },
  capReached: {
    en: 'Yearly cap reached',
    fr: 'Plafond annuel atteint',
    de: 'Jahresgrenze erreicht',
    es: 'Tope anual alcanzado',
  },
  enterReading: {
    en: 'Enter a reading',
    fr: 'Saisir un relevé',
    de: 'Zählerstand eingeben',
    es: 'Introducir lectura',
  },
  indexLabel: {
    en: 'Injection index (kWh)',
    fr: "Index d'injection (kWh)",
    de: 'Zählerstand (kWh)',
    es: 'Índice de vertido (kWh)',
  },
  noTariff: {
    en: 'No tariff yet: finish the configuration of the integration.',
    fr: "Pas encore de tarif : terminez la configuration de l'intégration.",
    de: 'Noch keine Vergütung: Schließe die Konfiguration der Integration ab.',
    es: 'Todavía no hay tarifa: termine la configuración de la integración.',
  },
  initFailed: {
    en: 'Initialization failed, check the integration logs.',
    fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
    de: 'Initialisierung fehlgeschlagen, sieh dir die Protokolle der Integration an.',
    es: 'La inicialización ha fallado, consulte los registros de la integración.',
  },
  indexMissing: {
    en: 'No index received: the field is empty.',
    fr: 'Aucun index reçu : le champ est vide.',
    de: 'Kein Zählerstand erhalten: Das Feld ist leer.',
    es: 'No se ha recibido ningún índice: el campo está vacío.',
  },
  restarted: {
    en: 'The next reading will be the new starting point. Totals are kept.',
    fr: 'Le prochain relevé servira de nouveau point de départ. Les totaux sont conservés.',
    de: 'Der nächste Zählerstand wird der neue Ausgangspunkt. Die Summen bleiben erhalten.',
    es: 'La próxima lectura será el nuevo punto de partida. Los totales se conservan.',
  },
};

const LANGS = ['en', 'fr', 'de', 'es'];

/**
 * A multi-language text whose numbers are formatted for each language.
 * @param {(lang: string, n: (v: number, digits?: number) => string) => Record<string, string>} build
 */
const each = (build) =>
  Object.fromEntries(
    LANGS.map((lang) => [
      lang,
      build(lang, (v, digits = 3) => formatNumber(v, lang, digits))[lang],
    ]),
  );

/** Texts built from values, formatted for each language. */
export const MESSAGES = {
  /** The index text could not be read as a number. */
  indexUnreadable: (text) => ({
    en: `"${text}" is not a meter index: send a number of kWh (or Wh with the Wh unit).`,
    fr: `« ${text} » n'est pas un index : envoyez un nombre de kWh (ou de Wh avec l'unité Wh).`,
    de: `„${text}“ ist kein Zählerstand: Sende eine Zahl in kWh (oder Wh mit der Einheit Wh).`,
    es: `«${text}» no es un índice: envíe un número de kWh (o de Wh con la unidad Wh).`,
  }),

  /** First reading: nothing counted yet. */
  baseline: (index) =>
    each((lang, n) => ({
      en: `Starting point recorded: ${n(index)} kWh. The next reading counts the energy injected since.`,
      fr: `Point de départ enregistré : ${n(index)} kWh. Le prochain relevé comptera l'énergie injectée depuis.`,
      de: `Ausgangspunkt gespeichert: ${n(index)} kWh. Der nächste Zählerstand zählt die seitdem eingespeiste Energie.`,
      es: `Punto de partida registrado: ${n(index)} kWh. La próxima lectura contará la energía vertida desde entonces.`,
    })),

  /** A lower index than the last one. */
  restart: (index) =>
    each((lang, n) => ({
      en: `The index went down: new meter assumed, counting starts again from ${n(index)} kWh.`,
      fr: `L'index a baissé : nouveau compteur supposé, le comptage repart de ${n(index)} kWh.`,
      de: `Der Zählerstand ist gesunken: Neuer Zähler angenommen, die Zählung beginnt neu bei ${n(index)} kWh.`,
      es: `El índice ha bajado: se supone un contador nuevo, el recuento vuelve a empezar en ${n(index)} kWh.`,
    })),

  /** A reading counted. */
  counted: ({ kwh, revenue, today, currency }) =>
    each((lang, n) => {
      const m = (v) => formatMoney(v, currency, lang);
      return {
        en: `+${n(kwh)} kWh, +${m(revenue)}. Today: ${m(today)}.`,
        fr: `+${n(kwh)} kWh, +${m(revenue)}. Aujourd'hui : ${m(today)}.`,
        de: `+${n(kwh)} kWh, +${m(revenue)}. Heute: ${m(today)}.`,
        es: `+${n(kwh)} kWh, +${m(revenue)}. Hoy: ${m(today)}.`,
      };
    }),

  /** More energy than the panels can produce in the elapsed time. */
  implausible: ({ kwh, hours }) =>
    each((lang, n) => ({
      en: `Refused: +${n(kwh)} kWh in ${n(hours, 1)} h is more than the peak power allows. Check the unit (kWh or Wh).`,
      fr: `Refusé : +${n(kwh)} kWh en ${n(hours, 1)} h dépasse ce que permet la puissance crête. Vérifiez l'unité (kWh ou Wh).`,
      de: `Abgelehnt: +${n(kwh)} kWh in ${n(hours, 1)} h ist mehr, als die Spitzenleistung erlaubt. Prüfe die Einheit (kWh oder Wh).`,
      es: `Rechazado: +${n(kwh)} kWh en ${n(hours, 1)} h supera lo que permite la potencia pico. Compruebe la unidad (kWh o Wh).`,
    })),

  /**
   * The "Show the tariff" action.
   * @param {import('./tariffs.js').Tariff} tariff
   */
  tariff: (tariff) =>
    each((lang, n) => {
      const rate = (cents) => `${n(cents, 4)} ${centsUnit(tariff.currency, lang)}/kWh`;
      const date = (iso) => formatDate(iso, lang);
      const period = tariff.period
        ? tariff.period.to
          ? `${date(tariff.period.from)} – ${date(tariff.period.to)}`
          : `${date(tariff.period.from)} →`
        : null;
      const cap =
        tariff.capKwh !== null
          ? { kwh: n(tariff.capKwh, 0), rate: rate(tariff.capRate * 100) }
          : null;
      const custom = tariff.custom;
      const table = custom && tariff.tableCents !== null ? rate(tariff.tableCents) : null;
      const lines = {
        en: [
          `Applicable rate: ${rate(tariff.cents)}${custom ? ' (typed in the configuration)' : ''}.`,
          table ? `Rate of the official tables: ${table}.` : '',
          tariff.band ? `Band: ${tariff.band}${period ? `, period ${period}` : ''}.` : '',
          cap ? `Beyond ${cap.kwh} kWh per contract year: ${cap.rate}.` : '',
          `Source: ${tariff.source}`,
        ],
        fr: [
          `Tarif applicable : ${rate(tariff.cents)}${custom ? ' (saisi dans la configuration)' : ''}.`,
          table ? `Tarif des tables officielles : ${table}.` : '',
          tariff.band ? `Tranche : ${tariff.band}${period ? `, période ${period}` : ''}.` : '',
          cap ? `Au-delà de ${cap.kwh} kWh par année de contrat : ${cap.rate}.` : '',
          `Source : ${tariff.source}`,
        ],
        de: [
          `Geltende Vergütung: ${rate(tariff.cents)}${custom ? ' (in der Konfiguration eingegeben)' : ''}.`,
          table ? `Wert der amtlichen Tabellen: ${table}.` : '',
          tariff.band ? `Leistung: ${tariff.band}${period ? `, Zeitraum ${period}` : ''}.` : '',
          cap ? `Über ${cap.kwh} kWh pro Vertragsjahr: ${cap.rate}.` : '',
          `Quelle: ${tariff.source}`,
        ],
        es: [
          `Tarifa aplicable: ${rate(tariff.cents)}${custom ? ' (introducida en la configuración)' : ''}.`,
          table ? `Tarifa de las tablas oficiales: ${table}.` : '',
          tariff.band ? `Tramo: ${tariff.band}${period ? `, periodo ${period}` : ''}.` : '',
          cap ? `Por encima de ${cap.kwh} kWh por año de contrato: ${cap.rate}.` : '',
          `Fuente: ${tariff.source}`,
        ],
      };
      return { [lang]: lines[lang].filter(Boolean).join('\n') };
    }),
};

/** c€, ct, p: the cent of the currency as each language writes it. */
export function centsUnit(currency, lang) {
  if (currency === 'GBP') {
    return 'p';
  }
  return lang === 'de' ? 'ct' : lang === 'es' ? 'cént.' : 'c€';
}

/** "2024-05-15" → "15/05/2024", "15.05.2024", "5/15/2024"... */
export function formatDate(iso, language) {
  return new Intl.DateTimeFormat(language, { timeZone: 'UTC' }).format(
    new Date(`${iso}T00:00:00Z`),
  );
}

/**
 * The text of a multi-language object in `language`, English otherwise.
 * @param {Record<string, string>} text
 * @param {string} language
 */
export function pick(text, language) {
  return text[language] ?? text.en;
}

/**
 * An action that failed: Gladys shows it in red, with the text in the
 * user's language (a returned message shows in green).
 */
export class ActionFailure extends Error {
  /** @param {Record<string, string>} text */
  constructor(text) {
    super(text.en);
    this.message = text;
  }
}

/** Money, formatted for a language: "1,23 €", "£1.23". */
export function formatMoney(value, currency, language, digits = 2) {
  return new Intl.NumberFormat(language, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);
}

/** A number for a language: "6,3", "1 234,5". */
export function formatNumber(value, language, digits = 2) {
  return new Intl.NumberFormat(language, { maximumFractionDigits: digits }).format(value);
}
