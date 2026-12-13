# Rémi — Juste nous deux.

Application privée réservée à **Ryan et Marie** : attentions instantanées, photo du jour,
question du jour à révélation simultanée, calendrier de notre histoire, humeurs, jeux et espace « On se retrouve ».

- **App** : React Native + Expo SDK 58 (Expo Router, React Compiler), publiée comme **app web installable**
  (PWA publiée sur GitHub Pages) ; la même base peut aussi produire des apps natives iOS / Android
- **Backend** : Supabase (Postgres + RLS, Auth OTP e-mail, Storage privé, Realtime, Edge Functions, pg_cron)
- **Push** : Web Push standard (VAPID) pour la PWA, Expo Push pour le natif, déclenchés par des triggers Postgres

## Démarrer

```bash
npm install
cp .env.example .env        # renseigner l'URL, la clé anon Supabase et la clé VAPID publique
npx expo start --web        # version web en local
npm run build:web           # PWA prête à héberger dans dist/
```

Mise en production pas à pas : **[docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md)**.
Architecture, modèle de données, sécurité, design system et feuille de route : **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Vérifications

```bash
npx tsc --noEmit                         # typage
npx eslint src                           # lint (dont règles React Compiler)
PGHOST=… PGUSER=postgres ./supabase/tests/run.sh   # 35 tests RLS sur un PostgreSQL vierge
```

## Structure

```
src/
  app/                  Écrans (Expo Router)
    (tabs)/             Nous · Souvenirs · Jouer · Se parler · Notre monde
    sign-in, onboarding Connexion par code e-mail, profil, appairage
    photo/, event, game/, attention/, settings
  components/           Design system (ui.tsx) et composants métier
  hooks/                Accès aux données (TanStack Query) par domaine
  content/              Contenus : 365 phrases, questions, attentions, catalogues
  lib/                  Supabase (session chiffrée), push, médias, dates, erreurs, export
  providers/            Session/bulle du couple, synchronisation temps réel
  theme/                Jetons de design (couleurs, typo, rayons, mouvements)
supabase/
  migrations/           Schéma, RLS, notifications, stockage, liste d'adresses autorisées
  functions/            Edge Functions : push (Web Push + Expo), delete-account
  tests/                Tests d'intégration des règles de sécurité
public/                 PWA : manifeste, service worker, icônes
scripts/build-web.mjs   Build web + balises PWA (iPhone, thème, noindex)
```
