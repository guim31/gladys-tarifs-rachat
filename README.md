# Feed-in Tariffs for Gladys Assistant

A [Gladys Assistant](https://gladysassistant.com) external integration: the solar
feed-in tariff that applies to your installation, and the revenue of the energy you
inject, per day, month and year.

- **France**: obligation d'achat (EDF OA or an approved buyer), arrêté "S21" of
  6 October 2021 and its changes: the quarterly CRE grids for surplus and total
  sale up to 100 kWp, the 1,600-hour yearly cap, and the single 1.1 c€/kWh rate of
  the requests from 5 June 2026 with its 2 % yearly rise.
- **Germany**: EEG 2023 fixed feed-in tariff for rooftop systems up to 100 kW
  commissioned from 2023, partial or full feed-in, weighted band by band.
- **United Kingdom**: Smart Export Guarantee, at the rate of your supplier.

Embedded, dated tables: no network access, no account. The energy comes from the
index of your injection meter, reported by a Gladys scene (or typed by hand).

Developed and tested without a real Gladys instance, on the SDK's fake Gladys:
feedback welcome. Not affiliated with EDF, the CRE, the Bundesnetzagentur or Ofgem.

## What you get

- A **Feed-in tariff** device: the rate per kWh, revenue today, this month, this
  year.
- A **Feed-in revenue** dashboard widget, with a button to enter a reading.
- Scene triggers: **Daily feed-in summary** (energy and revenue of the day that
  ended), **Injection readings stopped** (no reading for 24 hours).
- A scene action: **Report the injection index**, returning the energy and revenue
  it added.
- Actions: show the applicable tariff (with its official source), enter a meter
  reading, start counting again after a meter change.

## Requirements

- Gladys Assistant 5.3.0 or later.
- An injection (or production) index in Gladys, or readings typed by hand.

## Installation

In Gladys, **Integrations → Install from GitHub**, then
`https://github.com/guim31/gladys-tarifs-rachat`. The full documentation, in
[English](docs/en.md), [French](docs/fr.md), [German](docs/de.md) and
[Spanish](docs/es.md), explains the configuration and the scene that feeds the
index.

## Sources and updates

- France: CRE open data, "Arrêtés tarifaires photovoltaïques en métropole",
  <https://www.cre.fr/documents/open-data/arretes-tarifaires-photovoltaiques-en-metropole.html>.
- Germany: Bundesnetzagentur, EEG-Förderung und -Fördersätze,
  <https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/ErneuerbareEnergien/EEG_Foerderung/start.html>.

The official files are kept in `test/fixtures/official/` and the tests compare
every embedded value with them. Each new CRE (quarterly) or Bundesnetzagentur
(half-yearly) publication calls for a new release.

## Limitations

- France: mainland only, up to 100 kWp, requests from 9 October 2021; the yearly
  S21 indexation and the 2022 "case B" rates go through the contract rate field.
- Germany: commissioning 2023 to 2026, up to 100 kW; unpaid negative-price hours
  are not deducted.
- The energy between two readings is counted on the day of the second one.

## Development

```bash
npm ci
npm run format:check && npm run lint && npm test
npx -y github:GladysAssistant/integration-store --skip-image-check .
```

## Credits

Tariff values: Commission de régulation de l'énergie (CRE) and Bundesnetzagentur,
public data. Rules explained by [photovoltaique.info](https://www.photovoltaique.info)
(Hespul). Built on the official
[integration template](https://github.com/GladysAssistant/integration-template-js)
and [SDK](https://github.com/GladysAssistant/integration-sdk-js).

## License

Apache-2.0, see [LICENSE](LICENSE).
