# Feed-in Tariffs

Le prix auquel votre électricité solaire est rachetée, et ce que vous rapporte
l'énergie injectée, dans Gladys : France (obligation d'achat avec EDF OA ou un
organisme agréé), Allemagne (tarif EEG) et Royaume-Uni (Smart Export Guarantee).

Sans lien avec EDF, la CRE, la Bundesnetzagentur ni l'Ofgem. Développée et testée
sans instance Gladys réelle (sur le faux Gladys du SDK), à partir des fichiers
officiels des tarifs : vos retours sont les bienvenus.

## Présentation

- **France** : les tarifs officiels de l'arrêté du 6 octobre 2021 (« S21 ») et de
  ses modifications, trimestre par trimestre, en vente du surplus et en vente totale
  jusqu'à 100 kWc, y compris le tarif unique de 1,1 c€/kWh des demandes à partir du
  5 juin 2026 et sa hausse de 2 % par an. Le tarif est fixé par la date de la
  demande complète de raccordement et la tranche de la puissance totale (≤ 3, ≤ 9,
  ≤ 36, ≤ 100 kWc).
- **Allemagne** : le tarif d'injection fixe de l'EEG 2023 pour les installations
  sur bâtiment jusqu'à 100 kW mises en service depuis 2023, en injection partielle
  ou totale, payé tranche par tranche comme le prévoit la loi.
- **Royaume-Uni** : chaque fournisseur fixe son tarif SEG : saisissez le vôtre.

L'intégration compte l'énergie injectée à partir des relevés de votre compteur
d'injection et en déduit les revenus du jour, du mois et de l'année. Elle ne fait
aucune requête réseau et ne demande aucun compte.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Pour compter les revenus : un compteur dont l'index d'injection (ou de
  production, en vente totale) est dans Gladys — Linky via une intégration,
  Shelly EM, onduleur… — ou des relevés saisis à la main.

## Installation

1. Dans Gladys, ouvrez **Intégrations → Installer depuis GitHub** et saisissez
   `https://github.com/guim31/gladys-tarifs-rachat`.
2. Remplissez la configuration (ci-dessous) et enregistrez.
3. Ouvrez l'onglet **Découverte** et ajoutez l'appareil **Tarif de rachat**.
4. Sur un tableau de bord, ajoutez le widget **Revenus du rachat**.

## Configuration

- **Pays** : France métropolitaine, Allemagne ou Royaume-Uni.
- **Type de vente** : surplus (vous consommez votre production et vendez le reste)
  ou totale.
- **Puissance crête** : en kWc, décimales acceptées (`6,3`). En France, la
  puissance totale P+Q de l'installation.
- **Date qui fixe le tarif** : en France, la date de la demande complète de
  raccordement (elle figure sur votre contrat) ; en Allemagne, la date de mise en
  service. `15/05/2024` et `2024-05-15` conviennent. Inutile au Royaume-Uni.
- **Date de prise d'effet du contrat** (facultatif) : l'anniversaire qui ouvre
  chaque année de contrat. Le plafond annuel et la hausse annuelle du tarif 2026 en
  partent ; vide, ce sont les années civiles.
- **Tarif de votre contrat** (facultatif) : en centimes par kWh (c€, ct ou pence).
  Il remplace les tables : le tarif indexé de votre dernière facture, un contrat
  que les tables ne couvrent pas (ancien arrêté, plus de 100 kWc), ou votre tarif
  SEG (obligatoire au Royaume-Uni).
- **Langue des noms de fonctionnalités** : français par défaut.

Le statut de connexion de l'intégration dit ce qui manque quand aucun tarif ne
s'applique.

## Alimenter l'index d'injection

Gladys ne permet pas à une intégration de lire les appareils d'une autre. Une
scène fait le lien :

1. Déclencheur : toutes les heures (ou au changement de l'index du compteur).
2. Action **Récupérer la dernière valeur** de votre index d'injection.
3. Action **Feed-in Tariffs : relever l'index d'injection**, avec la valeur de
   l'étape précédente insérée dans le champ **Index d'injection** ; choisissez
   l'unité Wh si votre compteur compte en Wh.

Le premier relevé sert de point de départ ; chaque relevé suivant compte l'énergie
injectée depuis le précédent, sur le jour local du relevé. Un relevé inférieur au
précédent est pris pour un nouveau compteur (le comptage repart de lui). Un relevé
supérieur à ce que la puissance crête peut produire dans le temps écoulé est
refusé (le plus souvent, un index en Wh envoyé comme des kWh).

Sans compteur dans Gladys, saisissez l'index lu sur votre compteur depuis l'écran
de configuration (**Saisir un relevé du compteur**) ou depuis le widget.

## L'appareil

**Tarif de rachat**, quatre fonctionnalités en lecture seule, en euros (ou en
livres) :

| Fonctionnalité              | Valeur                                       |
| --------------------------- | -------------------------------------------- |
| Tarif de rachat (€/kWh)     | le tarif qui s'applique aujourd'hui, par kWh |
| Revenu du rachat du jour    | revenu de l'énergie comptée aujourd'hui      |
| Revenu du rachat du mois    | revenu du mois civil                         |
| Revenu du rachat de l'année | revenu de l'année civile                     |

Les valeurs sont envoyées à chaque relevé et à chaque nouveau jour, et renvoyées
toutes les 6 heures.

## Widget du tableau de bord

**Revenus du rachat** : le dispositif et la tranche, le tarif, les revenus du jour,
du mois et de l'année, l'énergie injectée, l'heure du dernier relevé, le plafond
annuel quand il est atteint, et un bouton **Saisir un relevé**. Deux réglages
masquent le bloc d'énergie et le bouton.

## Déclencheurs de scène

### Bilan quotidien du rachat

Peu après minuit, pour la journée écoulée : `date`, `energy_kwh`, `revenue` et
`currency`, pour vous envoyer « Hier : 12,4 kWh injectés, 1,61 € ».

### Relevés d'injection interrompus

Aucun relevé depuis 24 heures : la scène qui envoie l'index est peut-être cassée.
Variables `hours_since` et `last_reading`. Déclenché une fois, jusqu'au relevé
suivant.

## Action de scène

**Relever l'index d'injection** (champs **Index d'injection**, **Unité**) renvoie
`energy_kwh` et `revenue`, l'énergie et le revenu ajoutés par le relevé, pour les
étapes suivantes de la scène.

## Actions

- **Afficher le tarif applicable** : le tarif, sa tranche et sa période, le
  plafond annuel et la source officielle.
- **Saisir un relevé du compteur** : un relevé saisi à la main.
- **Repartir de zéro** : après un changement de compteur, le prochain relevé
  devient le nouveau point de départ ; les totaux restent.

## Calcul des revenus

Revenu = énergie entre deux relevés × tarif applicable. En France (S21), les kWh
au-delà de 1 600 heures à la puissance crête sur une année de contrat sont payés
5 c€/kWh (4 c€/kWh pour les demandes à partir du 28 mars 2025), sans indexation.
Les tarifs français sont hors TVA. En Allemagne, une installation est payée
tranche par tranche : 15 kW = 10 kW au tarif « jusqu'à 10 kW » et 5 kW au tarif
« jusqu'à 40 kW ».

## Tables des tarifs et mises à jour

Les tables sont embarquées et datées ; leurs sources officielles :

- France : open data de la CRE, « Arrêtés tarifaires photovoltaïques en
  métropole »,
  <https://www.cre.fr/documents/open-data/arretes-tarifaires-photovoltaiques-en-metropole.html>
  (fichier du 8 juin 2026), et photovoltaique.info pour les règles de 2026.
- Allemagne : Bundesnetzagentur, EEG-Förderung und -Fördersätze,
  <https://www.bundesnetzagentur.de/DE/Fachthemen/ElektrizitaetundGas/ErneuerbareEnergien/EEG_Foerderung/start.html>
  (tarifs jusqu'à décembre 2026).

Les tests comparent chaque valeur embarquée à ces fichiers officiels. À chaque
nouvelle publication de la CRE ou de la Bundesnetzagentur, une nouvelle version de
l'intégration suit : mettez-la à jour depuis Gladys.

## Dépannage

- **Le statut signale un champ manquant ou illisible** : corrigez-le dans la
  configuration ; le message le nomme.
- **Les revenus restent à 0** : vérifiez qu'une scène envoie l'index (le widget
  affiche le dernier relevé), et que le premier relevé (le point de départ) est
  suivi d'autres.
- **« Refusé : dépasse ce que permet la puissance crête »** : l'unité est fausse
  (Wh envoyés comme des kWh), ou la puissance crête est trop basse.
- **Votre facture indique un autre tarif** : les tarifs S21 sont indexés à chaque
  année de contrat (coefficient L) ; saisissez le tarif de votre dernière facture
  dans **Tarif de votre contrat**.

## Limites

- France : métropole continentale seulement (les zones non interconnectées ont
  leurs propres tarifs), jusqu'à 100 kWc, demandes à partir du 9 octobre 2021. Les
  demandes du 1er mai au 30 juillet 2022 qui ont choisi les tarifs du « cas B », et
  l'indexation annuelle S21, passent par le champ du tarif du contrat.
- Allemagne : mises en service de 2023 à 2026, jusqu'à 100 kW ; les heures à prix
  négatif non payées depuis le Solarspitzengesetz ne sont pas déduites.
- Le plafond français compte les kWh depuis l'installation de l'intégration : ceux
  injectés plus tôt dans la même année de contrat ne sont pas connus, et le plafond
  est atteint plus tard.
- L'énergie entre deux relevés est comptée sur le jour du second : envoyez l'index
  souvent (toutes les heures) pour des jours exacts.
- Les totaux sont gardés dans les données de l'intégration, pas dans le suivi de
  l'énergie de Gladys.

## Crédits

Valeurs des tarifs : Commission de régulation de l'énergie (CRE) et
Bundesnetzagentur, données publiques. Règles expliquées par photovoltaique.info
(Hespul).
