# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.0.0] - 2026-12-04

### Added

- The solar feed-in tariff of your installation: France (obligation d'achat,
  S21 quarterly CRE grids for surplus and total sale up to 100 kWp, and the
  single 1.1 c€/kWh rate from 5 June 2026 with its 2 % yearly rise), Germany
  (EEG 2023, band by band) and the United Kingdom (your SEG rate).
- Revenue of the injected energy today, this month and this year, from the
  readings of your injection meter reported by a scene or typed by hand, with
  the French 1,600-hour yearly cap.
- A "Feed-in revenue" dashboard widget with a button to enter a reading.
- Scene triggers "Daily feed-in summary" and "Injection readings stopped", and
  the scene action "Report the injection index".
- Actions to show the applicable tariff with its official source, enter a
  reading and start counting again after a meter change.
- Documentation in English, French, German and Spanish.

[Unreleased]: https://github.com/guim31/gladys-tarifs-rachat/compare/v1.0.0...HEAD
[1.0.0]: https://github.com/guim31/gladys-tarifs-rachat/releases/tag/v1.0.0
