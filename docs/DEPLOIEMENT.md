# Déploiement de Rémi

Compter environ une heure la première fois. Prérequis : Node 20+, un compte [Supabase](https://supabase.com),
un compte [Expo](https://expo.dev), un compte Apple Developer (99 €/an, indispensable pour installer l'app et
recevoir des notifications sur iPhone) et, pour Android, un projet Firebase (gratuit, pour FCM).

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

### 1.5 Edge Functions
```bash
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

## 2. Application (Expo / EAS)

### 2.1 Configuration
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

### 2.2 Identifiants de notifications
- **iOS** : `npx eas-cli@latest credentials -p ios` → laisser EAS créer la clé **APNs** (compte Apple Developer).
- **Android** : Firebase → Paramètres du projet → Comptes de service → générer une clé JSON,
  puis `npx eas-cli@latest credentials -p android` → *Google Service Account Key for Push Notifications (FCM V1)*.

### 2.3 Construire et installer sur vos deux téléphones
Distribution **privée**, l'app n'apparaît jamais sur l'App Store public.

```bash
npx eas-cli@latest device:create                                   # enregistrer chaque iPhone (lien à ouvrir sur le téléphone)
npx eas-cli@latest build --profile preview --platform ios          # build interne installable via un lien
npx eas-cli@latest build --profile preview --platform android      # APK installable directement
```
Pour le développement : `--profile development`, puis `npx expo start` et ouvrir l'app de développement.
Alternative iOS : `--profile production` puis `npx eas-cli@latest submit -p ios` → **TestFlight** en test interne (vous deux uniquement).

Mises à jour du code JavaScript sans réinstaller : `npx eas-cli@latest update --branch production`.

---

## 3. Première utilisation

1. Ryan ouvre Rémi, saisit son e-mail, entre le code reçu, choisit son prénom.
2. **Créer notre bulle** → (date de début facultative) → un code à 8 caractères s'affiche, valable 48 h, usage unique.
3. Marie se connecte de la même façon puis **J'ai reçu un code** → la bulle s'ouvre chez les deux, en direct.
4. Chacun accepte les notifications. Envoyez un premier « ❤️ Je pense à toi ».

---

## 4. Dépannage

| Symptôme | Piste |
|---|---|
| « Cette adresse n'est pas autorisée » | Adresse absente de `private.allowed_emails` ou hook non branché (1.3). |
| Pas de code reçu | Modèle d'e-mail sans `{{ .Token }}` ; limites du SMTP intégré ; dossier spam. |
| Pas de notification | `select push_status from notifications order by created_at desc limit 5;` : `not_configured` → étape 1.4 ; `no_token` → notifications refusées ou projectId manquant (2.1) ; `error:InvalidCredentials` → étape 2.2. Les notifications ne fonctionnent pas sur simulateur. |
| Écran « Configuration requise » | Fichier `.env` absent ou variables EAS non définies. |

## 5. Sauvegardes, export et suppression
- Le plan Supabase Pro inclut des sauvegardes quotidiennes ; en gratuit, exportez régulièrement (`npx supabase db dump`).
- Dans l'app : **Notre monde → Réglages → Exporter nos souvenirs** (JSON + liens photos 7 jours).
- **Supprimer mon compte** efface définitivement les données personnelles (Edge Function `delete-account`).
