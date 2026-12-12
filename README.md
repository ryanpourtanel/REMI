# Rémi — Juste nous deux.

Application mobile privée (iOS & Android) réservée à **Ryan et Marie** : attentions instantanées, photo du jour,
question du jour à révélation simultanée, calendrier de notre histoire, humeurs, jeux et espace « On se retrouve ».

- **App** : React Native + Expo SDK 58 (Expo Router, React Compiler, NativeTabs Liquid Glass sur iOS 26)
- **Backend** : Supabase (Postgres + RLS, Auth OTP e-mail, Storage privé, Realtime, Edge Functions, pg_cron)
- **Push** : Expo Push Service (APNs / FCM), déclenché côté serveur par des triggers Postgres

## Démarrer

```bash
npm install
cp .env.example .env        # renseigner l'URL et la clé anon Supabase
npx expo start              # nécessite un build de développement (modules natifs)
```

Mise en production pas à pas : **[docs/DEPLOIEMENT.md](docs/DEPLOIEMENT.md)**.
Architecture, modèle de données, sécurité, design system et feuille de route : **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)**.

## Vérifications

```bash
npx tsc --noEmit                         # typage
npx eslint src                           # lint (dont règles React Compiler)
PGHOST=… PGUSER=postgres ./supabase/tests/run.sh   # 31 tests RLS sur un PostgreSQL vierge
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
  functions/            Edge Functions : push, delete-account
  tests/                Tests d'intégration des règles de sécurité
```
