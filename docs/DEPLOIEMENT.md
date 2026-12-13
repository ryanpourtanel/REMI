# Déploiement de Rémi

Rémi se déploie comme une **app web installable** (PWA) : un site privé que Ryan et Marie ajoutent à
l'écran d'accueil de leur téléphone. Il s'ouvre alors en plein écran avec l'icône du cœur et reçoit les
notifications, sans App Store ni compte Apple Developer.

Il faut compter environ 45 minutes la première fois. Tout est gratuit :

- un compte [Supabase](https://supabase.com), qui stocke les données ;
- un ordinateur avec [Node.js 20+](https://nodejs.org), pour quelques commandes (étapes 1.2 et 1.5).

> Le dépôt GitHub peut être public : il ne contient ni données ni secret. La confidentialité repose sur
> la connexion par code e-mail réservée à vos deux adresses, et sur les règles de sécurité de la base (RLS).
> Les clés secrètes ne vont **jamais** dans le dépôt : uniquement dans les secrets Supabase.

---

## 1. Supabase

### 1.1 Créer le projet
Dashboard → **New project**. Région conseillée : **West EU (Paris)**. Notez la *Project ref* (`abcd1234…`).

### 1.2 Appliquer les migrations
```bash
npx supabase login
npx supabase link --project-ref <ref>
npx supabase db push          # applique supabase/migrations/*.sql dans l'ordre
```

### 1.3 Authentification (code à 6 chiffres par e-mail)
1. **Authentication → Providers → Email** : activé, *Confirm email* activé.
2. **Authentication → Email Templates → Magic Link** : remplacer le contenu par un texte contenant le code, par ex. :
   ```html
   <h2>Rémi ❤️</h2><p>Ton code : <strong>{{ .Token }}</strong></p><p>Il expire dans une heure.</p>
   ```
   Faire de même pour **Confirm signup** (premier envoi).
3. **Authentication → Hooks → Before User Created** : type *Postgres*, fonction `public.hook_before_user_created`.
4. **SQL Editor** — déclarer les deux seules adresses autorisées :
   ```sql
   insert into private.allowed_emails (email) values ('adresse-de-ryan@exemple.fr'), ('adresse-de-marie@exemple.fr');
   ```
5. (Recommandé) **Authentication → SMTP Settings** : brancher un SMTP (Brevo, Resend…) ; le SMTP intégré est très limité.

### 1.4 Secrets pour les notifications push
Générez un secret aléatoire (`openssl rand -hex 32`), puis dans le **SQL Editor** :
```sql
select vault.create_secret('https://<ref>.supabase.co', 'project_url');
select vault.create_secret('<SECRET_ALEATOIRE>', 'push_webhook_secret');
```

### 1.5 Edge Functions et clés des notifications web
Générez une paire de clés pour les notifications web (VAPID), une fois pour toutes :
```bash
npx web-push generate-vapid-keys
```
Gardez les deux clés de côté. La **publique** ira aussi dans les variables GitHub (étape 2.2) ; la **privée** reste
uniquement dans Supabase, ne la collez nulle part ailleurs.
```bash
npx supabase secrets set VAPID_PUBLIC_KEY=<CLE_PUBLIQUE> VAPID_PRIVATE_KEY=<CLE_PRIVEE> VAPID_SUBJECT=mailto:<votre-adresse>
npx supabase secrets set PUSH_WEBHOOK_SECRET=<SECRET_ALEATOIRE>
npx supabase functions deploy push --no-verify-jwt   # appelée par la base, protégée par le secret partagé
npx supabase functions deploy delete-account         # JWT utilisateur vérifié
```

### 1.6 Rappels de dates importantes (pg_cron)
**Database → Extensions** : activer `pg_cron`, puis :
```sql
select cron.schedule('remi-date-reminders', '0 8 * * *', $$select public.send_date_reminders()$$); -- 9 h à Paris
```

### 1.7 Vérifier
- **Database → Publications → supabase_realtime** : les tables de Rémi y figurent (créées par la migration).
- **Storage** : buckets `daily-photos` et `memories`, tous deux **privés**.

---

## 2. Le site (GitHub Pages)

Le site est construit et publié automatiquement par GitHub (`.github/workflows/pages.yml`) à chaque
modification de `main`, à l'adresse **https://ryanpourtanel.github.io/REMI/**.

### 2.1 Activer GitHub Pages (une seule fois)
Dépôt → **Settings → Pages → Build and deployment → Source : GitHub Actions**.

### 2.2 Relier le site à Supabase
Dans **Project Settings → API** de Supabase, notez la *Project URL* et la clé **anon public**. Ces
valeurs sont publiques par nature : la sécurité repose sur les règles RLS. Ne prenez **jamais** la clé
`service_role`.

Dépôt → **Settings → Secrets and variables → Actions → onglet Variables**, ajoutez :

| Nom | Valeur |
|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` | la Project URL |
| `EXPO_PUBLIC_SUPABASE_ANON_KEY` | la clé anon public |
| `EXPO_PUBLIC_VAPID_PUBLIC_KEY` | la clé VAPID **publique** (1.5) |

Puis **Actions → Site web → Run workflow** pour reconstruire le site avec ces valeurs.

### 2.3 Prévenir Supabase de l'adresse du site
**Authentication → URL Configuration** : **Site URL** = `https://ryanpourtanel.github.io/REMI/`.

> Autre hébergeur possible : Vercel (`vercel.json` est prêt). Importez le dépôt, ajoutez les trois
> mêmes variables dans **Environment Variables**, sans `REMI_BASE_PATH` puisque le site est alors à la
> racine de son domaine.

### 2.4 Installer sur vos téléphones
- **iPhone** (iOS 16.4 ou plus récent) : ouvrez l'adresse dans **Safari**, touchez **Partager**, puis
  **Sur l'écran d'accueil**. Ouvrez ensuite Rémi **depuis l'icône** et connectez-vous là : la connexion
  faite dans Safari n'est pas partagée avec l'icône. Les notifications ne marchent que depuis l'icône.
- **Android** : ouvrez l'adresse dans **Chrome**, menu **⋮**, puis **Installer l'application** (ou
  **Ajouter à l'écran d'accueil**).

Ce qui diffère de la version native : pas de Face ID pour verrouiller l'app pour l'instant, et pas de
vibrations au toucher sur iPhone (Safari ne les permet pas).

---

## 3. Première utilisation

1. Ryan ouvre Rémi depuis l'icône, saisit son e-mail, entre le code reçu, choisit son prénom.
2. **Créer notre bulle** → (date de début facultative) → un code à 8 caractères s'affiche, valable 48 h, usage unique.
3. Marie se connecte de la même façon puis **J'ai reçu un code** → la bulle s'ouvre chez les deux, en direct.
4. Sur l'accueil, chacun touche **Activer les notifications** et accepte. Envoyez un premier « ❤️ Je pense à toi ».

---

## 4. Dépannage

| Symptôme | Piste |
|---|---|
| « Cette adresse n'est pas autorisée » | Adresse absente de `private.allowed_emails` ou hook non branché (1.3). |
| Pas de code reçu | Modèle d'e-mail sans `{{ .Token }}` ; limites du SMTP intégré ; dossier spam. |
| Pas de notification | `select push_status from notifications order by created_at desc limit 5;` : `not_configured` → étape 1.4 ; `no_token` → notifications pas activées sur ce téléphone (sur iPhone : app ouverte depuis l'icône ?) ; erreur `web:` → clés VAPID (1.5 et 2.2) différentes entre Supabase et GitHub. |
| « Activer les notifications » ne fait rien sur iPhone | Rémi est ouvert dans Safari et non depuis l'icône (2.4), ou iOS antérieur à 16.4. Si vous avez refusé : Réglages → Notifications → Rémi. |
| Écran « Configuration requise » | Variables absentes (2.2) : ajoutez-les puis relancez **Actions → Site web → Run workflow**. |

## 5. Sauvegardes, export et suppression
- Le plan Supabase Pro inclut des sauvegardes quotidiennes ; en gratuit, exportez régulièrement (`npx supabase db dump`).
- Dans l'app : **Notre monde → Réglages → Exporter nos souvenirs** (JSON + liens photos 7 jours).
- **Supprimer mon compte** efface définitivement les données personnelles (Edge Function `delete-account`).

---

## Annexe — Version native (App Store / Play Store)

Facultatif, si un jour vous voulez une vraie app native (compte Apple Developer à 99 €/an).

### A.1 Configuration
```bash
npm install
cp .env.example .env   # EXPO_PUBLIC_SUPABASE_URL et EXPO_PUBLIC_SUPABASE_ANON_KEY (Project Settings → API)
npx eas-cli@latest login
npx eas-cli@latest init   # renseigne extra.eas.projectId dans app.json (requis pour les jetons push)
```
Si besoin, remplacez `fr.notrebulle.remi` (app.json : `ios.bundleIdentifier`, `android.package`) par un identifiant à vous.

Les variables `.env` ne sont pas envoyées aux serveurs de build : déclarez-les aussi dans EAS.
```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://<ref>.supabase.co --environment production --environment preview --environment development --visibility plaintext
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value <clé anon> --environment production --environment preview --environment development --visibility plaintext
```

### A.2 Identifiants de notifications
- **iOS** : `npx eas-cli@latest credentials -p ios` → laisser EAS créer la clé **APNs** (compte Apple Developer).
- **Android** : Firebase → Paramètres du projet → Comptes de service → générer une clé JSON,
  puis `npx eas-cli@latest credentials -p android` → *Google Service Account Key for Push Notifications (FCM V1)*.

### A.3 Construire et installer sur vos deux téléphones
Distribution **privée**, l'app n'apparaît jamais sur l'App Store public.

```bash
npx eas-cli@latest device:create                                   # enregistrer chaque iPhone (lien à ouvrir sur le téléphone)
npx eas-cli@latest build --profile preview --platform ios          # build interne installable via un lien
npx eas-cli@latest build --profile preview --platform android      # APK installable directement
```
Pour le développement : `--profile development`, puis `npx expo start` et ouvrir l'app de développement.
Alternative iOS : `--profile production` puis `npx eas-cli@latest submit -p ios` → **TestFlight** en test interne (vous deux uniquement).

Mises à jour du code JavaScript sans réinstaller : `npx eas-cli@latest update --branch production`.
