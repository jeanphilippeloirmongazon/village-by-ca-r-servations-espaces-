# Suivi budgétaire Village by CA Alsace Vosges — Analyse fonctionnelle et technique

Document de cadrage préalable à la génération du code, tel que demandé au point 15
du cahier des charges. Périmètre : remplace/complète le fichier
`suivi_budgetaire_2026_v1_actualise.xlsx` par une application web.

> **Décision de périmètre en attente de confirmation utilisateur** — voir section 11
> « Décisions techniques et limites ». Ce document pose l'architecture cible ;
> aucun code applicatif n'a encore été généré.

---

## 1. Analyse fonctionnelle

### 1.1 Acteurs
- **Administrateur** : configure les lignes budgétaires, les budgets annuels, les
  règles de classification, les seuils d'alerte, gère les utilisateurs.
- **Gestionnaire** : importe les PDF, corrige et valide les factures, gère les
  documents exclus, exporte les rapports.
- **Lecteur** : consulte le dashboard, les factures validées, les exports — aucune
  écriture.

### 1.2 Cycle de vie d'une dépense
```
PDF déposé → extraction (texte natif ou OCR) → parsing structuré →
contrôle de cohérence (HT + TVA = TTC) → détection de doublon →
proposition de catégorie (score de confiance) → statut "À vérifier" ou "Importé" →
validation manuelle (Gestionnaire) → statut "Validé" / "Comptabilisé" →
agrégation dans le réalisé de la ligne budgétaire concernée
```
Un document jamais rattaché à une ligne budgétaire (non comptable, doublon,
illisible) part dans **Documents exclus** et ne compte jamais dans le réalisé.

### 1.3 Règle d'or
> Aucune donnée absente d'un document ne doit être inventée. Toute valeur
> incertaine est stockée avec un `confidence_score` (0–1) et, en dessous d'un
> seuil paramétrable (défaut 0.7), la facture bascule automatiquement en statut
> **« À vérifier »**.

---

## 2. Architecture technique

### 2.1 Vue d'ensemble

```
┌─────────────────────────────────────────────────────────────┐
│  Next.js (App Router, TypeScript) — même projet que          │
│  l'app de réservation, nouveau segment de routes /budget      │
│  ┌───────────────┐  ┌────────────────┐  ┌─────────────────┐  │
│  │ Dashboard      │  │ Import PDF     │  │ Admin (rôles,   │  │
│  │ Factures       │  │ (drag&drop)    │  │ catégories,     │  │
│  │ Synthèse mens. │  │                │  │ règles)         │  │
│  └───────────────┘  └────────────────┘  └─────────────────┘  │
└───────────────┬───────────────────────────────────────────────┘
                │ Server Actions / Route Handlers (API sécurisée)
┌───────────────▼───────────────────────────────────────────────┐
│  Supabase (même projet, nouveau schéma `budget`)               │
│  - Postgres (types numeric, jamais float)                      │
│  - Auth (email/mdp + rôles via table `users` + RLS par rôle)   │
│  - Storage (bucket privé `invoices` — PDF originaux)           │
│  - Edge Function / worker : file d'attente de traitement PDF   │
└───────────────┬───────────────────────────────────────────────┘
                │
┌───────────────▼───────────────────────────────────────────────┐
│  Pipeline d'extraction (asynchrone, hors requête HTTP)          │
│  1. pdf-parse → texte natif si disponible                      │
│  2. sinon rendu image (pdf.js) + OCR (tesseract.js, fr+en)      │
│  3. parsing structuré (regex + heuristiques dates/montants/TVA) │
│  4. calcul confidence_score par champ                           │
└─────────────────────────────────────────────────────────────────┘
```

### 2.2 Stack retenue
| Couche | Choix | Justification |
|---|---|---|
| Frontend | Next.js 16 (App Router) + TypeScript + Tailwind | déjà en place dans le repo |
| Backend | Route Handlers + Server Actions Next.js | pas de service séparé à opérer |
| Base de données | PostgreSQL via Supabase | déjà provisionné, RLS natif |
| Auth | Supabase Auth (email/mot de passe) + table `profiles.role` | rôles = Admin/Gestionnaire/Lecteur |
| Stockage PDF | Supabase Storage, bucket privé `invoices` | URL signées, jamais public |
| Extraction texte | `pdf-parse` (Node) | gratuit, local, pas de clé API |
| OCR | `tesseract.js` (fr+eng) en tâche de fond | fonctionne sans service payant ; interface `OcrProvider` pour brancher plus tard Google Vision / Azure Form Recognizer / AWS Textract si la qualité doit monter |
| Traitement asynchrone | file `documents` avec statut `pending/processing/done/error` consommée par une route cron/Edge Function | évite de bloquer l'upload de masse |
| Graphiques | Recharts | léger, accessible, SSR-friendly |
| Export | `exceljs` (Excel), CSV natif, `@react-pdf/renderer` (PDF) | |
| Décimal | `numeric(14,2)` en base, librairie `decimal.js` côté app | jamais de `number` flottant pour les montants |

### 2.3 Sécurité
- RLS Postgres : un `Lecteur` ne peut que `SELECT` sur les vues publiques ; un
  `Gestionnaire` peut `INSERT/UPDATE` sur `documents`, `invoices`,
  `invoice_allocations`, `excluded_documents` ; seul l'`Administrateur` modifie
  `budget_categories`, `budgets`, `classification_rules`, `users`.
- Toute mutation sensible passe par une fonction serveur qui écrit une ligne
  dans `audit_logs` (qui, quoi, avant/après, quand).
- PDF stockés dans un bucket privé, accès via URL signée à durée limitée.

---

## 3. Schéma de base de données (résumé — DDL complet fourni au module 1)

| Table | Rôle | Clés/contraintes majeures |
|---|---|---|
| `organizations` | multi-établissement (ici un seul : Village Alsace Vosges) | PK id |
| `users` | comptes applicatifs | FK `auth.users.id`, `role` enum(admin, manager, reader) |
| `fiscal_years` | exercices (2026, 2027…) | unique(organization_id, year) |
| `budget_categories` | les 8 lignes + extensibles | unique(organization_id, code) ; `is_active` |
| `budgets` | budget annuel/mensuel par catégorie et exercice | unique(category_id, fiscal_year_id) ; `amount_ht numeric(14,2)` |
| `suppliers` | fournisseurs normalisés | unique(organization_id, normalized_name) |
| `documents` | fichier importé brut (1 PDF = 1 document) | `file_hash` unique par organisation, `status`, `ocr_used`, `raw_text` |
| `invoices` | facture extraite (peut être liée à un `document`, ou 0 si non comptable) | FK `document_id`, montants `numeric(14,2)`, contrainte `amount_ht + vat_amount = amount_ttc` (tolérance 0,01) |
| `invoice_allocations` | ventilation d'une facture sur 1..n catégories | FK `invoice_id`, `category_id` ; somme des `amount_ht` = `invoices.amount_ht` |
| `monthly_forecasts` | prévisionnel saisi/calculé par mois et catégorie | unique(category_id, fiscal_year_id, month) |
| `classification_rules` | règles d'affectation automatique | pattern (fournisseur/mot-clé) → `category_id`, priorité |
| `excluded_documents` | documents écartés du réalisé | FK `document_id`, `reason` enum, `decided_by`, `reintegrated_at` nullable |
| `duplicate_candidates` | paires de documents suspectés doublons | FK document_a/document_b, `similarity_score`, `status` (pending/confirmed/rejected) |
| `audit_logs` | traçabilité | `table_name`, `record_id`, `action`, `old_value` jsonb, `new_value` jsonb, `actor_id`, `created_at` |

Le schéma SQL complet (DDL, index, RLS policies) sera livré dans le premier
module de code, sous `supabase/migrations/`, en suivant la convention déjà
utilisée par `supabase/schema.sql`.

---

## 4. Règles de calcul budgétaire

Pour une catégorie *c* et un exercice *y* :

```
réalisé_HT(c)      = Σ invoice_allocations.amount_ht
                      pour les factures au statut ∈ {Validé, Comptabilisé}
TVA(c)             = Σ invoice_allocations.vat_amount (au prorata de la ventilation)
réalisé_TTC(c)     = réalisé_HT(c) + TVA(c)
restant_HT(c)      = budget_annuel_HT(c) - réalisé_HT(c)
%_consommé(c)      = réalisé_HT(c) / budget_annuel_HT(c)          [si budget > 0]
taux_théorique(t)  = jours_écoulés_exercice(t) / jours_exercice     (prorata temporis au jour près)
prévisionnel(c)    = réalisé_HT(c) + dépenses_restantes_prévues(c)
   où dépenses_restantes_prévues, au choix de la méthode active :
     - extrapolation linéaire = réalisé_HT(c) / taux_théorique(t) - réalisé_HT(c)
     - moyenne 3 derniers mois × mois restants
     - engagements saisis manuellement (monthly_forecasts.is_manual = true)
écart_prévisionnel(c) = prévisionnel(c) - budget_annuel_HT(c)
```

**Statut** (seuils paramétrables, défauts ci-dessous) :
- **Gris** : budget non renseigné (`budget_annuel_HT` = 0 ou null)
- **Vert** : `%_consommé(c) ≤ taux_théorique(t) + 10 points` ET `prévisionnel(c) ≤ budget_annuel_HT(c)`
- **Orange** : au-delà du seuil vert mais `%_consommé(c) < 100%` ET pas de dépassement prévisionnel majeur
- **Rouge** : `%_consommé(c) ≥ 100%` OU `prévisionnel(c) > budget_annuel_HT(c)`

Tous les montants sont calculés en `numeric` (Postgres) / `Decimal` (app), jamais
en `float`, pour éviter les erreurs d'arrondi cumulées sur l'exercice.

---

## 5. Parcours utilisateurs (principaux)

1. **Connexion → Dashboard** (tout rôle) : vision globale en < 10 s.
2. **Import de masse** (Gestionnaire) : dépose 50 PDF → suit la progression →
   voit doublons et erreurs → passe à la validation.
3. **Validation d'une facture** (Gestionnaire) : ouvre le PDF à côté des champs
   extraits → corrige si besoin → accepte/modifie la catégorie suggérée → valide.
4. **Ventilation multi-catégorie** (Gestionnaire) : une facture mixte (ex. facture
   travaux + communication) est répartie en % ou montants sur plusieurs lignes.
5. **Gestion des exclus** (Gestionnaire/Admin) : réexamine un document exclu,
   éventuellement le réintègre avec commentaire.
6. **Administration budgets** (Admin) : ajuste les budgets annuels/mensuels,
   active/désactive une catégorie, crée une règle de classification.
7. **Export mensuel** (tout rôle avec droit lecture) : génère le pack Excel/PDF
   pour une période donnée (CODIR, DAF…).

---

## 6. Liste des écrans

| Écran | Route | Rôles |
|---|---|---|
| Dashboard | `/budget` | tous |
| Import PDF | `/budget/import` | Gestionnaire, Admin |
| Factures (liste + détail) | `/budget/factures`, `/budget/factures/[id]` | tous (édition restreinte) |
| Documents exclus | `/budget/exclus` | Gestionnaire, Admin |
| Doublons à traiter | `/budget/doublons` | Gestionnaire, Admin |
| Synthèse mensuelle | `/budget/synthese` | tous |
| Prévisionnel | `/budget/previsionnel` | tous (saisie : Gestionnaire, Admin) |
| Administration — catégories & budgets | `/budget/admin/categories` | Admin |
| Administration — règles de classification | `/budget/admin/regles` | Admin |
| Administration — utilisateurs & rôles | `/budget/admin/utilisateurs` | Admin |
| Journal d'audit | `/budget/admin/journal` | Admin |
| Export | `/budget/export` | tous |

---

## 7. Plan de traitement des PDF

1. **Upload** : fichiers envoyés vers Supabase Storage (bucket `invoices`),
   une ligne `documents(status='pending')` créée par fichier avec le hash SHA-256.
2. **File d'attente** : un worker (route API appelée par un cron Supabase ou
   déclenchée à l'upload) traite les documents `pending` par lots.
3. **Extraction texte** : `pdf-parse` d'abord ; si le texte obtenu est vide ou
   trop court (< seuil de caractères), le PDF est considéré scanné.
4. **OCR** : rendu des pages en image (pdf.js) puis `tesseract.js` (langues fr+eng).
5. **Parsing structuré** : extraction par regex/heuristiques : dates (formats FR),
   montants (formats `1 234,56 €`), taux de TVA (0/5,5/10/20 %), n° de facture,
   nom fournisseur (normalisation + rapprochement `suppliers`).
6. **Contrôle de cohérence** : vérifie `HT + TVA ≈ TTC` (tolérance 1 centime) ;
   sinon statut `À vérifier`.
7. **Score de confiance** par champ (0–1) selon : présence effective dans le
   texte source, cohérence arithmétique, correspondance à un fournisseur connu.
8. **Suggestion de catégorie** : moteur de règles (`classification_rules`)
   + repli sur l'historique des affectations du même fournisseur.
9. **Détection de doublon** (voir §8) avant intégration au réalisé.
10. **Statut final** : `Importé` si tout cohérent et confiance haute, sinon
    `À vérifier`.

---

## 8. Détection des doublons

Score de similarité combiné (pondéré, seuil de bascule en « doublon probable »
paramétrable, défaut 0.85) :

| Signal | Poids | Méthode |
|---|---|---|
| Empreinte fichier identique (SHA-256) | 1.0 (doublon certain) | hash exact |
| N° facture + fournisseur identiques | 0.4 | égalité normalisée |
| Montant TTC identique | 0.2 | égalité exacte (numeric) |
| Date à ±3 jours | 0.15 | écart de dates |
| Nom de fichier similaire | 0.1 | distance de Levenshtein normalisée |
| Similarité du texte source | 0.15 | shingling + Jaccard sur trigrammes |

Un hash identique classe automatiquement en doublon certain (`excluded_documents`,
motif « doublon »). Un score ≥ 0.85 sans hash identique crée une entrée
`duplicate_candidates(status='pending')` à arbitrer manuellement — jamais
intégré au réalisé tant que non tranché.

---

## 9. Critères d'acceptation (extrait, par module)

- Un budget créé sans montant est affiché en gris, jamais en vert/rouge.
- `montant_HT + TVA` différent de `montant_TTC` de plus de 0,01 € → statut
  « À vérifier », jamais auto-validé.
- Deux factures avec le même hash SHA-256 ne peuvent jamais apparaître toutes
  les deux dans le réalisé.
- Une facture ventilée sur plusieurs catégories : la somme des allocations HT
  doit être égale au HT de la facture (contrainte vérifiée à l'enregistrement).
- Un Lecteur ne peut réaliser aucune écriture (vérifié par RLS, pas seulement
  par l'UI).
- Le dashboard affiche un statut cohérent avec le taux théorique du jour
  (recalcul quotidien, pas seulement à l'import).
- Toute suppression/exclusion demande une confirmation et est réversible
  (réintégration possible, tracée dans `audit_logs`).

---

## 10. Plan de développement par étapes

| Étape | Contenu | Sortie | Statut |
|---|---|---|---|
| 0 | Ce document | analyse validée | ✅ livré |
| 1 | Schéma SQL complet (migrations), rôles Auth, RLS, seed des 8 catégories + budgets 2026 | base fonctionnelle | ✅ livré |
| 2 | Dashboard (lecture seule, données de démo) : indicateurs + tableau + graphiques | 1re page utile | ✅ livré |
| 3 | Écran Factures (CRUD manuel, sans PDF) + synthèse mensuelle + prévisionnel | gestion sans import | 🟡 Factures + synthèse mensuelle livrés ; écran prévisionnel dédié (méthodes/saisie manuelle) restant |
| 4 | Upload PDF + extraction texte natif (sans OCR) + parsing + contrôle cohérence | import "PDF texte" | ✅ livré (voir §11 pour les limites observées) |
| 5 | OCR (tesseract.js) pour PDF scannés | import PDF complet | ✅ livré (français uniquement, voir §12) |
| 6 | Classification automatique + règles + ventilation multi-catégorie | affectation assistée | 🟡 ventilation multi-catégorie livrée à l'étape 3 ; suggestion automatique + règles restantes |
| 7 | Détection de doublons + documents exclus | fiabilisation | ✅ livré (seuil recalibré après test réel, voir §14) |
| 8 | Import Excel historique + exports Excel/CSV/PDF | bascule depuis l'existant | à venir |
| 9 | Administration (utilisateurs/rôles), journal d'audit | sécurité/gouvernance | à venir |
| 10 | Tests (règles de calcul, doublons, RLS), jeu de démo complet | recette | 🟡 tests de calcul (budget + synthèse mensuelle) livrés ; doublons/RLS restants |

---

## 11. Décisions techniques et limites (à confirmer)

- **Intégration** : le dépôt actuel héberge l'application de réservation de
  salles (`/`, `/reserver`, `/plan`), déjà en production sur `main`, en accès
  public sans authentification. Le suivi budgétaire propose des données
  financières sensibles avec RBAC strict — je propose de l'ajouter comme
  nouveau segment `/budget/*` du **même** projet Next.js/Supabase (réutilise
  l'infra existante, un seul déploiement), avec son propre schéma de tables et
  sa propre authentification, sans toucher aux routes de réservation. **Confirme-tu
  ce choix ?** (alternative : projet Supabase séparé, ou dépôt séparé.)
- **OCR** : implémenté avec `tesseract.js` (open-source, local, gratuit,
  aucune clé d'API requise) — voir §12 pour le détail technique. Qualité
  correcte sur des factures propres et bien contrastées, mais nettement en
  dessous d'un service cloud (Google Document AI, AWS Textract, Azure Form
  Recognizer) sur des scans de mauvaise qualité, tickets manuscrits ou mise en
  page complexe ; c'est pourquoi la confiance OCR est combinée à celle du
  parsing et qu'un score insuffisant bascule toujours la facture en
  « À vérifier » plutôt que d'être auto-validée. Un service cloud pourrait être
  branché plus tard en remplaçant `src/lib/budget/ocr.ts` sans toucher au
  reste du pipeline (le parsing par expressions régulières et le contrôle de
  cohérence sont indépendants de la source du texte).
- **Authentification** : l'app actuelle n'a aucun compte utilisateur. Je
  proposerai Supabase Auth (email/mot de passe) avec une table `profiles.role`
  — création des comptes par l'Administrateur (pas d'auto-inscription, vu la
  nature financière des données).
- **Volumétrie OCR** : le traitement d'OCR est CPU-intensif ; pour plusieurs
  centaines de PDF simultanés, la file d'attente traite par lots pour éviter
  de saturer les fonctions serverless — le temps de traitement total sera de
  plusieurs minutes, pas instantané, ce qui est communiqué à l'utilisateur via
  la barre de progression.

## 12. Retour d'expérience — module 4 (import PDF texte natif)

- **Extraction** : `pdf-parse` v2 (classe `PDFParse`, moteur pdf.js) fonctionne
  bien pour le texte natif, mais résout son fichier worker
  (`pdf.worker.mjs`) par un chemin relatif à `node_modules` au runtime —
  Turbopack/webpack le bundlent et cassent cette résolution
  (`Cannot find module .../pdf.worker.mjs`). Corrigé en ajoutant `pdf-parse`
  à `serverExternalPackages` dans `next.config.ts` (le paquet est alors
  chargé via `require` natif, hors bundle). À garder à l'esprit pour tout
  futur paquet basé sur pdf.js.
- **Parsing heuristique** (`src/lib/budget/invoice-parser.ts`) : extraction
  par expressions régulières sur le texte brut — fonctionne bien sur des
  factures françaises propres et bien structurées (montants HT/TVA/TTC,
  date, n° de facture, fournisseur), mais reste approximative : le
  fournisseur est deviné (première ligne plausible du texte, confiance
  0.4 seulement), et une mise en page inhabituelle ou un OCR de mauvaise
  qualité (module 5) dégradera nettement la précision. C'est pour cela que
  rien n'est jamais auto-validé : un score de confiance global sous 60 %,
  des champs HT/TTC manquants, ou une incohérence HT+TVA≠TTC basculent
  systématiquement la facture en « À vérifier ».
- **Catégorisation** : les factures importées n'ont volontairement aucune
  ventilation par catégorie à la création (l'extraction ne devine pas la
  catégorie budgétaire) — le Gestionnaire l'assigne dans `/budget/factures`.
  La suggestion automatique par règles/historique est le module 6.
- **Doublons** : seule l'empreinte SHA-256 du fichier est vérifiée à
  l'import (doublon exact). La détection par similarité (n° facture,
  montant, date, texte) sur des fichiers différents reste le module 7.

## 13. Retour d'expérience — module 5 (OCR)

- **Moteur** : `tesseract.js` (moteur Tesseract compilé en WebAssembly),
  langue française uniquement (`fra`), limité aux 5 premières pages d'un
  document pour borner le temps de traitement (~1–3 s/page). Un PDF détecté
  comme scanné (texte natif < 40 caractères) déclenche : rendu de chaque
  page en image via `pdf-parse` (`getScreenshot`), puis reconnaissance de
  texte par `tesseract.js` sur chaque image — sans aucun appel réseau, tout
  s'exécute localement.
- **Décision : anglais non couvert pour l'instant.** `tesseract.js` résout
  les données d'entraînement (`<langue>.traineddata`) depuis **un seul**
  dossier local par appel ; les paquets npm `@tesseract.js-data/<langue>`
  installent chacun dans leur propre dossier. Combiner fr+eng nécessiterait
  une étape de build copiant les deux fichiers dans un dossier partagé — non
  fait ici car les factures du Village by CA sont françaises. Documenté
  comme un choix de périmètre, pas un oubli ; voir `src/lib/budget/ocr.ts`
  pour l'extension.
- **Contrainte réseau réelle rencontrée** : par défaut, `tesseract.js`
  télécharge les fichiers `.traineddata` depuis `cdn.jsdelivr.net` — domaine
  bloqué par la politique réseau de cet environnement (403 à la connexion).
  Contournement propre (pas un hack) : les données d'entraînement sont aussi
  publiées comme **paquets npm** (`@tesseract.js-data/fra`,
  `@tesseract.js-data/eng`, publiés par le mainteneur du projet) ; installés
  via `npm install` (registre npm toujours autorisé) et référencés en local
  via l'option `langPath` de `createWorker`. Fonctionne aussi bien en
  développement qu'en production, sans dépendre d'un accès à un CDN au
  runtime.
- **Bundling Next.js/Turbopack** : `tesseract.js` a le même besoin que
  `pdf-parse` de résoudre des fichiers (worker, wasm) par chemin relatif à
  `node_modules` au runtime — ajouté à `serverExternalPackages` aux côtés de
  `pdf-parse` et `tesseract.js-core` dans `next.config.ts`. Vérifié en
  conditions réelles (build de production + navigateur, pas seulement en
  `next dev`) : sans ce réglage, l'échec serait identique à celui rencontré
  avec `pdf-parse` (module worker introuvable dans le bundle serveur).
- **Confiance combinée** : la confiance de Tesseract (issue de la
  reconnaissance d'image) est fusionnée avec celle du parsing par expressions
  régulières (`blendConfidence`, testé unitairement) — un caractère mal
  reconnu par l'OCR (ex. « 1 » lu comme « l ») peut donner un texte qui
  *ressemble* à un montant valide pour le parseur ; la confiance OCR, elle,
  reflète l'incertitude réelle de la reconnaissance et fait baisser le score
  global en conséquence.
- **Limite de qualité assumée** : sur un scan net et bien cadré, la
  reconnaissance est fiable pour du texte imprimé standard. Sur un scan de
  mauvaise qualité, incliné, ou avec une police inhabituelle, la précision
  chute nettement en dessous de ce qu'offrirait un service cloud spécialisé
  facture (Document AI, Textract, Form Recognizer) — d'où le seuil de
  confiance à 60 % et le fait qu'aucune facture OCRisée n'est jamais
  auto-validée sans passage par « À vérifier » en cas de doute.

## 14. Retour d'expérience — module 7 (doublons et documents exclus)

- **Modèle de données** : `duplicate_candidates` et `excluded_documents`
  référencent des **factures** (`invoices`), pas des documents bruts — une
  exclusion est une décision sur une facture (motif, lien vers une autre
  facture, décideur, réversibilité), cohérent avec le fait qu'un document
  non comptable ne devient jamais une facture à part entière dans le
  pipeline. Le schéma initial du module 1 les avait rattachés à `documents`
  par anticipation ; corrigé sans risque, aucune donnée n'existant encore
  dans un projet Supabase réel. Au passage, l'enum partagé entre le statut
  des factures et celui des documents a été séparé en deux
  (`invoice_status` / `document_processing_status`) — les deux cycles de
  vie sont différents (un document n'est jamais « validé » ou
  « comptabilisé », par exemple).
- **Fournisseur et n° de facture scorés séparément.** Le premier jet
  combinait « n° de facture + fournisseur identiques » en un seul signal à
  0,4 (comme décrit en section 8). En testant avec deux vraies factures
  quasi identiques (même fournisseur, même montant, même date, texte
  quasi identique, mais dont l'extraction n'avait pas su lire le numéro de
  facture — un échec de parsing déjà rencontré au module 3), le doublon
  n'était jamais détecté : sans numéro de facture, ce signal à 0,4 ne
  contribuait jamais, et les signaux restants ne suffisaient pas à
  atteindre 0,85. Corrigé en séparant fournisseur (0,15) et n° de facture
  (0,25) en deux signaux indépendants — un fournisseur identique compte
  désormais même si le numéro n'a pas pu être extrait, ce qui est le cas
  le plus fréquent en pratique.
- **Seuil recalibré de 0,85 à 0,65** après ce même test : même avec les
  signaux séparés, une paire de factures identiques mais sans numéro
  extrait (fournisseur + montant + date + texte, sans nom de fichier
  proche) plafonne autour de 0,65. Un seuil à 0,85 aurait nécessité un nom
  de fichier très proche en plus — rarement le cas en pratique (factures
  reçues par des canaux différents, renommées, etc.). 0,65 reste
  suffisamment strict : un seul signal fort (ex. fournisseur + n° de
  facture sans le reste) ne suffit pas à franchir le seuil.
- **Bug réel trouvé en testant dans le navigateur (pas seulement en
  tests unitaires)** : le texte source (`raw_text`) du document en cours
  de traitement n'était enregistré en base **qu'après** l'appel à la
  détection de doublons, alors que celle-ci le relit immédiatement pour
  comparer les textes — le signal de similarité de texte était donc
  systématiquement absent pour la facture qui vient d'être importée.
  Corrigé en enregistrant le texte extrait avant de lancer la détection.
- **Stores de démonstration et `globalThis`** : en testant le flux complet
  (upload → détection → page `/budget/doublons`), une page pourtant à jour
  affichait « Aucun doublon en attente » alors que la facture venait d'être
  détectée comme doublon probable. Cause réelle : la Server Action d'import
  ne revalidait pas le chemin `/budget/doublons` (`revalidatePath`), et
  Next.js sert cette page comme contenu statique pré-généré tant qu'elle
  n'est pas explicitement invalidée. Corrigé en ajoutant l'appel manquant.
  En creusant cette panne, les stores de démonstration en mémoire
  (`*-fallback-store.ts`) ont aussi été rendus plus robustes en les
  rattachant à `globalThis` plutôt qu'à de simples variables de module —
  une Server Action et une page peuvent finir dans des chunks de bundle
  séparés qui, selon la configuration, ne partagent pas forcément la même
  instance de module ; `globalThis` garantit un singleton unique quel que
  soit le découpage, à la manière du pattern classique pour un client
  Prisma en développement Next.js.
