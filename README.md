# Village by CA — Réservation d'espaces

Application de réservation des espaces (salles, coworking, bureaux) : calendrier
hebdomadaire avec filtres par espace et formulaire de réservation.

## Démarrage

```bash
npm install
npm run dev
```

Ouvrir [http://localhost:3000](http://localhost:3000).

Sans configuration Supabase, l'application fonctionne en mode démo : les
espaces affichés sont les données de référence (`src/lib/spaces-fallback.ts`)
et les réservations créées via le formulaire sont stockées en mémoire côté
navigateur (perdues au rechargement de la page).

## Configuration Supabase

1. Créer un projet sur [supabase.com](https://supabase.com).
2. Exécuter `supabase/schema.sql` dans l'éditeur SQL du projet : il crée les
   tables `spaces` et `reservations`, active la Row Level Security et
   insère les 8 espaces avec leur descriptif.
3. Copier `.env.local.example` vers `.env.local` et renseigner l'URL du
   projet et sa clé anonyme (Project Settings → API) :

   ```bash
   cp .env.local.example .env.local
   ```

4. Relancer `npm run dev` : le calendrier et le formulaire lisent et
   écrivent alors directement dans Supabase.

## Fonctionnalités

- **Calendrier** (`/`) : planning hebdomadaire par espace, boutons de filtre
  avec tooltip au survol (capacité + descriptif), et panneau « Descriptif
  des espaces » affichant tous les espaces ou uniquement celui filtré.
- **Réservation** (`/reserver`) : formulaire de réservation affichant la
  capacité et la description de l'espace sélectionné sous le menu déroulant.
- **Suivi budgétaire** (`/budget`) : dashboard budget contre réalisé du
  Village by CA (8 lignes budgétaires 2026), voir `docs/budget-tracking/` pour
  l'analyse fonctionnelle et technique complète et le plan de développement
  par étapes.
  - `/budget` — dashboard (KPIs, tableau de synthèse, graphiques).
  - `/budget/factures` — gestion des factures (CRUD manuel, filtres,
    sélection multiple pour changement de statut en masse, ventilation
    d'une facture sur plusieurs catégories, historique des modifications).
  - `/budget/synthese` — synthèse mensuelle (réalisé par catégorie et par
    mois, détail HT/TVA/TTC/cumul/écarts par catégorie).
  - `/budget/import` — glisser-déposer de PDF, extraction du texte natif
    (`pdf-parse`) ou, à défaut, OCR local français (`tesseract.js`, sans
    service cloud, 5 premières pages) sur les PDF scannés, puis analyse
    heuristique (fournisseur, n° de facture, date, montants HT/TVA/TTC,
    taux de TVA) avec score de confiance par champ, contrôle HT+TVA=TTC,
    détection de doublon par empreinte SHA-256. Un PDF dont l'OCR ne
    reconnaît aucun texte exploitable est marqué « à vérifier » pour saisie
    manuelle. Les factures importées n'ont pas encore de catégorie
    (à assigner dans Factures) : la suggestion automatique est une étape
    ultérieure du plan.
  - `/budget/doublons` — doublons détectés par similarité (fournisseur,
    n° de facture, montant TTC, date à ±3 jours, nom de fichier, texte
    source) sur des fichiers différents (l'empreinte SHA-256 identique est
    déjà filtrée à l'import). Chaque candidat affiche les deux factures
    côte à côte, le score et les signaux concordants ; « Exclure celle-ci »
    ou « Ce n'est pas un doublon ». Aucune facture en attente de revue
    n'est comptée dans le réalisé.
  - `/budget/exclus` — documents écartés du réalisé (doublons confirmés,
    documents non comptables, attestations, cartes d'adhérent…), avec
    motif, décideur, date, commentaire et réintégration réversible.
  - Classification automatique arrive à une étape ultérieure du plan.

## Structure

- `src/app` — pages Next.js (App Router)
- `src/components` — composants UI (calendrier, filtres, formulaire, tooltip,
  `src/components/budget` pour le dashboard budgétaire)
- `src/lib` — accès aux données (Supabase + fallback local), types, utilitaires
  (`src/lib/budget` pour les règles de calcul et l'accès aux données budgétaires)
- `supabase/schema.sql` — schéma SQL et données de seed (réservation d'espaces)
- `supabase/budget-schema.sql` — schéma SQL, RLS et seed du suivi budgétaire
- `docs/budget-tracking/` — analyse fonctionnelle et technique du suivi budgétaire

## Tests

```bash
npm test
```

Couvre les règles de calcul budgétaire (`src/lib/budget/calculations.test.ts`) :
taux théorique, seuils de statut (vert/orange/rouge/gris), méthodes de
prévisionnel, cohérence HT+TVA=TTC ; la synthèse mensuelle
(`src/lib/budget/monthly-synthesis.test.ts`) : agrégation par mois, exclusion
des factures non validées, cumul et écarts au budget ; l'extraction PDF
(`src/lib/budget/invoice-parser.test.ts`) : parsing des montants, dates,
n° de facture, gestion des séparateurs de milliers, score de confiance,
fusion de la confiance OCR, décision d'import (« Importé » vs « À vérifier ») ;
et la détection de doublons (`src/lib/budget/duplicate-detection.test.ts`) :
similarité de noms de fichiers et de texte, proximité de dates, score
combiné et seuil de détection.
