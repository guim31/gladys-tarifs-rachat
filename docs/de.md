# Feed-in Tariffs

Der Preis, zu dem dein Solarstrom abgenommen wird, und was dir die eingespeiste
Energie einbringt, in Gladys: Frankreich (obligation d'achat mit EDF OA oder einem
zugelassenen Abnehmer), Deutschland (EEG-Einspeisevergütung) und das Vereinigte
Königreich (Smart Export Guarantee).

Nicht mit EDF, der CRE, der Bundesnetzagentur oder Ofgem verbunden. Entwickelt und
getestet ohne echte Gladys-Instanz (mit dem Test-Gladys des SDK), anhand der
amtlichen Tarifdateien: Rückmeldungen sind willkommen.

## Überblick

- **Frankreich**: die amtlichen Tarife der Verordnung vom 6. Oktober 2021 („S21“)
  und ihrer Änderungen, Quartal für Quartal, für Überschuss- und Volleinspeisung
  bis 100 kWp, einschließlich des Einheitstarifs von 1,1 c€/kWh für Anträge ab dem 5. Juni 2026 und seiner jährlichen Erhöhung um 2 %. Der Tarif wird durch das
  Datum des vollständigen Netzanschlussantrags („demande complète de
  raccordement“) und die Klasse der Gesamtleistung festgelegt (≤ 3, ≤ 9, ≤ 36,
  ≤ 100 kWp).
- **Deutschland**: die feste Einspeisevergütung des EEG 2023 für Anlagen auf
  Gebäuden bis 100 kW mit Inbetriebnahme ab 2023, Teil- oder Volleinspeisung,
  anteilig nach Leistungsklassen wie im Gesetz.
- **Vereinigtes Königreich**: Jeder Versorger legt seinen SEG-Tarif selbst fest:
  Gib deinen ein.

Die Integration zählt die eingespeiste Energie aus den Ständen deines
Einspeisezählers und berechnet daraus die Erlöse des Tages, des Monats und des
Jahres. Dabei stellt sie keine Netzwerkanfrage und braucht kein Konto.

## Voraussetzungen

- Gladys Assistant 5.3.0 oder neuer.
- Für die Erlöse: ein Zähler, dessen Einspeise- (oder bei Volleinspeisung
  Erzeugungs-)Zählerstand in Gladys ist — Linky über eine Integration, Shelly EM,
  Wechselrichter … — oder von Hand eingegebene Zählerstände.

## Installation

1. Öffne in Gladys **Integrationen → Von GitHub installieren** und gib
   `https://github.com/guim31/gladys-tarifs-rachat` ein.
2. Fülle die Konfiguration aus (siehe unten) und speichere.
3. Öffne den Tab **Entdecken** und füge das Gerät **Einspeisevergütung** hinzu.
4. Füge auf einem Dashboard das Widget **Einspeiseerlöse** hinzu.

## Konfiguration

- **Land**: Frankreich (Festland), Deutschland oder Vereinigtes Königreich.
- **Einspeiseart**: Überschuss (du verbrauchst deinen Strom selbst und speist den
  Rest ein) oder Volleinspeisung.
- **Spitzenleistung**: in kWp, Dezimalstellen erlaubt (`6,3`). In Frankreich die
  Gesamtleistung P+Q der Anlage.
- **Datum, das die Vergütung festlegt**: in Frankreich das Datum des
  vollständigen Netzanschlussantrags (es steht in deinem Vertrag); in Deutschland
  das Datum der Inbetriebnahme. `15.05.2024` und `2024-05-15` funktionieren. Im
  Vereinigten Königreich nicht nötig.
- **Vertragsbeginn** (optional): der Jahrestag, mit dem jedes Vertragsjahr
  beginnt. Die französische Jahresgrenze und die jährliche Erhöhung des Tarifs
  2026 zählen ab diesem Tag; leer gelten Kalenderjahre.
- **Dein Vertragstarif** (optional): in Cent pro kWh (c€, ct oder Pence). Er
  ersetzt die Tabellen: der indexierte Tarif deiner letzten Abrechnung, ein
  Vertrag, den die Tabellen nicht abdecken (ältere Anlage, über 100 kWp), oder dein
  SEG-Tarif (im Vereinigten Königreich Pflicht).
- **Sprache der Funktionsnamen**: standardmäßig Französisch.

Der Verbindungsstatus der Integration sagt, was fehlt, wenn kein Tarif gilt.

## Den Einspeisezählerstand liefern

Gladys erlaubt einer Integration nicht, die Geräte einer anderen zu lesen. Eine
Szene stellt die Verbindung her:

1. Auslöser: stündlich (oder wenn sich der Zählerstand ändert).
2. Aktion **Letzten Wert abrufen** deines Einspeisezählerstands.
3. Aktion **Feed-in Tariffs: Einspeisezählerstand melden**, mit dem Wert des
   vorherigen Schritts im Feld **Einspeisezählerstand**; wähle die Einheit Wh,
   wenn dein Zähler in Wh zählt.

Der erste Zählerstand ist der Ausgangspunkt; jeder weitere zählt die seit dem
vorherigen eingespeiste Energie, am lokalen Tag des Zählerstands. Ein niedrigerer
Zählerstand als der vorherige gilt als neuer Zähler (die Zählung beginnt neu bei
ihm). Ein Zählerstand, der mehr ist, als die Spitzenleistung in der vergangenen
Zeit erzeugen kann, wird abgelehnt (meistens ein Wh-Wert, der als kWh gesendet
wurde).

Ohne Zähler in Gladys gibst du den abgelesenen Zählerstand in der Konfiguration
(**Zählerstand eingeben**) oder im Widget ein.

## Das Gerät

**Einspeisevergütung**, vier schreibgeschützte Funktionen in Euro (oder Pfund):

| Funktion                    | Wert                              |
| --------------------------- | --------------------------------- |
| Einspeisevergütung (€/kWh)  | der heute geltende Tarif pro kWh  |
| Einspeiseerlös heute        | Erlös der heute gezählten Energie |
| Einspeiseerlös diesen Monat | Erlös des Kalendermonats          |
| Einspeiseerlös dieses Jahr  | Erlös des Kalenderjahres          |

Die Werte werden bei jedem Zählerstand und zu Beginn jedes Tages gesendet und alle
6 Stunden wiederholt.

## Dashboard-Widget

**Einspeiseerlöse**: Regelung und Leistungsklasse, Tarif, Erlöse von heute, diesem
Monat und diesem Jahr, eingespeiste Energie, Zeit des letzten Zählerstands, die
Jahresgrenze, wenn sie erreicht ist, und eine Schaltfläche **Zählerstand
eingeben**. Zwei Einstellungen blenden den Energieblock und die Schaltfläche aus.

## Szenen-Auslöser

### Tägliche Einspeisebilanz

Kurz nach Mitternacht, für den vergangenen Tag: `date`, `energy_kwh`, `revenue`
und `currency`, um dir „Gestern: 12,4 kWh eingespeist, 0,96 €“ zu schicken.

### Einspeise-Zählerstände ausgeblieben

Seit 24 Stunden kein Zählerstand: Die Szene, die ihn meldet, ist vielleicht
kaputt. Variablen `hours_since` und `last_reading`. Einmal ausgelöst, bis zum
nächsten Zählerstand.

## Szenen-Aktion

**Einspeisezählerstand melden** (Felder **Einspeisezählerstand**, **Einheit**)
liefert `energy_kwh` und `revenue`, die durch den Zählerstand hinzugekommene
Energie und den Erlös, für die nächsten Schritte der Szene.

## Aktionen

- **Geltende Vergütung anzeigen**: Tarif, Leistungsklasse und Zeitraum,
  Jahresgrenze und amtliche Quelle.
- **Zählerstand eingeben**: ein von Hand eingegebener Zählerstand.
- **Zählung neu beginnen**: Nach einem Zählerwechsel wird der nächste Zählerstand
  der neue Ausgangspunkt; die Summen bleiben.

## Berechnung der Erlöse

Erlös = Energie zwischen zwei Zählerständen × geltender Tarif. In Frankreich (S21)
werden die kWh über 1.600 Stunden bei Spitzenleistung pro Vertragsjahr mit
5 c€/kWh vergütet (4 c€/kWh für Anträge ab dem 28. März 2025), ohne Indexierung.
Französische Tarife verstehen sich ohne MwSt. In Deutschland wird eine Anlage
anteilig vergütet: 15 kW = 10 kW zum Satz „bis 10 kW“ und 5 kW zum Satz
„bis 40 kW“.

## Tariftabellen und Aktualisierungen

Die Tabellen sind eingebaut und datiert; ihre amtlichen Quellen:

- Frankreich: Open Data der CRE, „Arrêtés tarifaires photovoltaïques en
  métropole“,
  <https://www.cre.fr/documents/open-data/arretes-tarifaires-photovoltaiques-en-metropole.html>
  (Datei vom 8. Juni 2026), und photovoltaique.info für die Regeln von 2026.
- Deutschland: Bundesnetzagentur, EEG-Förderung und -Fördersätze,
  <https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/ErneuerbareEnergien/EEG_Foerderung/start.html>
  (Sätze bis Dezember 2026).

Die Tests vergleichen jeden eingebauten Wert mit diesen amtlichen Dateien. Wenn
die CRE oder die Bundesnetzagentur neue Sätze veröffentlicht, folgt eine neue
Version der Integration: Aktualisiere sie in Gladys.

## Fehlerbehebung

- **Der Status meldet ein fehlendes oder unlesbares Feld**: Korrigiere es in der
  Konfiguration; die Meldung nennt es.
- **Die Erlöse bleiben bei 0**: Prüfe, dass eine Szene den Zählerstand meldet (das
  Widget zeigt den letzten Zählerstand) und dass auf den ersten Zählerstand (den
  Ausgangspunkt) weitere folgen.
- **„Abgelehnt: mehr, als die Spitzenleistung erlaubt“**: Die Einheit ist falsch
  (Wh als kWh gesendet) oder die Spitzenleistung zu niedrig.
- **Deine Abrechnung zeigt einen anderen Tarif**: Die französischen S21-Tarife
  werden jedes Vertragsjahr indexiert (Koeffizient L); gib den Tarif deiner letzten
  Abrechnung unter **Dein Vertragstarif** ein.

## Einschränkungen

- Frankreich: nur Festland (die nicht angeschlossenen Gebiete haben eigene
  Tarife), bis 100 kWp, Anträge ab dem 9. Oktober 2021. Anträge vom 1. Mai bis 30. Juli 2022 mit den Sätzen des „Falls B“ und die jährliche S21-Indexierung
  brauchen das Feld des Vertragstarifs.
- Deutschland: Inbetriebnahme von 2023 bis 2026, bis 100 kW; die seit dem
  Solarspitzengesetz unvergüteten Stunden mit negativen Preisen werden nicht
  abgezogen.
- Die französische Jahresgrenze zählt die kWh ab der Installation der Integration:
  Früher im selben Vertragsjahr eingespeiste kWh sind unbekannt, die Grenze wird
  später erreicht.
- Die Energie zwischen zwei Zählerständen zählt am Tag des zweiten: Melde den
  Zählerstand oft (stündlich) für genaue Tage.
- Die Summen liegen in den Daten der Integration, nicht in der Energieüberwachung
  von Gladys.

## Danksagung

Tarifwerte: Commission de régulation de l'énergie (CRE) und Bundesnetzagentur,
öffentliche Daten. Regeln erklärt von photovoltaique.info (Hespul).
