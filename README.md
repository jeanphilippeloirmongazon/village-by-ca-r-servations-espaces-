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

## Structure

- `src/app` — pages Next.js (App Router)
- `src/components` — composants UI (calendrier, filtres, formulaire, tooltip)
- `src/lib` — accès aux données (Supabase + fallback local), types, utilitaires
- `supabase/schema.sql` — schéma SQL et données de seed
