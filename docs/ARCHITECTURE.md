# Architecture de Rémi

## 1. Vue d'ensemble

```
 Téléphone de Ryan ┐                                 ┌ Téléphone de Marie
  PWA (Pages)     │  HTTPS (TLS) + WebSocket Realtime │  PWA (Pages)
                 ▼                                    ▼
        ┌──────────────────────── Supabase ────────────────────────┐
        │ Auth (e-mail + mot de passe, hook liste blanche)          │
        │ Postgres + RLS ── triggers ──► notifications ──► pg_net ──┼──► Edge Function « push » ──► Web Push (VAPID) / Expo Push
        │ Storage privé (daily-photos, memories), URL signées 1 h   │
        │ Realtime (postgres_changes filtré par RLS)                │
        │ pg_cron (rappels de dates)                                │
        └───────────────────────────────────────────────────────────┘
```

**Principe directeur** : le client n'est jamais une barrière de sécurité. Toute règle (deux membres maximum,
révélation simultanée, mode surprise, confidentialité de l'humeur, notifications) est appliquée **dans Postgres**.
La clé `anon` embarquée dans l'app est publique par nature ; la confidentialité ne dépend ni d'elle, ni du
caractère privé d'un dépôt GitHub.

## 2. Client

| Couche | Choix |
|---|---|
| Navigation | Expo Router, garde d'accès `Stack.Protected` selon l'état : `signed_out → needs_profile → needs_couple → waiting_partner → ready` |
| Plateformes | Web d'abord (PWA installable, `npm run build:web`, publiée sur GitHub Pages) ; mêmes écrans en natif. Les différences passent par des fichiers `*.web.ts(x)` : push, fichiers, routage des notifications, onglets |
| Onglets | Web : barre flottante en verre dépoli (`(tabs)/_layout.web.tsx`). Natif : `NativeTabs` (Liquid Glass sur iOS 26) |
| Données | TanStack Query (cache, chargements, erreurs, nouvelles tentatives) ; un hook par domaine dans `src/hooks` |
| Temps réel | `RealtimeSync` : un canal par couple, chaque changement invalide les clés de cache concernées |
| Session | Natif : `LargeSecureStore`, session chiffrée AES-256 dont la clé est dans le Keychain / Keystore. Web : stockage local du navigateur, propre à l'app installée |
| Animations | Reanimated 4 (ressorts, apparitions), retours haptiques systématiques (`lib/haptics`) |
| Images | expo-image (cache disque indexé par chemin), compression 1600 px / JPEG 80 %, **EXIF supprimés** |
| Biométrie | Natif : `AppLock`, Face ID / empreinte à l'ouverture (option) et pour afficher les moments intimes. Web : pas encore (piste : WebAuthn / passkeys) |

### États de chargement et d'erreur
Chaque écran gère les trois états : squelettes animés (`Skeleton`, `SkeletonCard`), erreurs en langage doux avec
« Réessayer » (`ErrorState` + `humanizeError`), et états vides illustrés (`EmptyState`). Les mutations affichent
un indicateur sur le bouton et un message en cas d'échec ; l'envoi d'une photo supprime le fichier si l'insertion échoue.

## 3. Design system (`src/theme`, `src/components/ui.tsx`)

- **Couleurs** : crème `#FAF5EE`, blanc cassé `#FFFCF8`, rouge profond `#A8172B`, rose poudré `#F2D4D7` ; palette
  sombre dédiée (rouge éclairci `#E2475D` pour le contraste). Section « On se retrouve » : tons bleu-gris apaisés.
- **Typographie** : serif système (New York sur iOS) pour les titres et citations, SF Pro / Roboto pour le texte,
  arrondie pour les chiffres et légendes. Respect de la taille de texte dynamique (plafonnée à ×1,6).
- **Formes** : cartes 28 px à coins continus, ombres très douces, puces en pilule.
- **Liquid Glass** : réservé aux éléments flottants (barre d'onglets native, carte d'attention reçue) via
  `expo-glass-effect`, avec repli flou (iOS < 26) ou surface opaque (Android).
- **Composants** : `Text`, `Card`, `Glass`, `Pressy` (ressort + haptique), `Button`, `Chip`, `Field`, `Avatar`,
  `SectionTitle`, `Skeleton`, `ErrorState`, `EmptyState`, `Pulse`, `Row`, `ToggleRow`, `DateField`, `TimeField`,
  `Screen`, `HeartLogo`, `RemoteImage`, `AttentionBar`, `AttentionBurst`, `MoodCard`, `RevealPanel`, `ChoiceGame`.
- **Accords** : chacun choisit « fier / fière / fier·ère » ; les textes sont accordés à l'affichage (`accord()`),
  jamais déduits du prénom.

## 4. Modèle de données

| Table | Rôle | Visibilité (RLS) |
|---|---|---|
| `couples` | La bulle : date de début, mode surprise, code d'invitation **haché** | Membres |
| `profiles` | Prénom, accord, anniversaire, jeton push, préférences de notification | Soi + partenaire ; `couple_id` non modifiable par le client |
| `attentions` | Attentions, réactions, émotions, besoins, réconciliation | Couple ; seul `seen_at` modifiable, par le destinataire |
| `custom_attentions` | Nos boutons personnalisés | Couple |
| `moods` | Humeur du jour (1 par personne et par jour) | Soi ; partenaire seulement si `shared` |
| `daily_photos` | Photo du jour (1 par personne et par jour) | Soi ; partenaire si mode surprise désactivé **ou** si j'ai publié ce jour-là |
| `photo_comments` | Réactions et commentaires | Seulement si la photo est visible |
| `events` | Calendrier « Notre histoire » | Couple |
| `reveal_answers` | Question du jour, Qui de nous deux, Tu préfères | Soi ; partenaire seulement si j'ai répondu (et pas passé) ; non modifiable |
| `notifications` | Boîte de réception + file push | Destinataire uniquement ; écrite seulement par des triggers |

Fonctions : `create_couple`, `join_couple`, `regenerate_invite` (appairage), `partner_answered_keys` (sait *que*
l'autre a répondu, jamais *quoi*), `send_date_reminders` (cron), `hook_before_user_created` (liste blanche).

### Appairage
Code à 8 caractères (alphabet sans caractères ambigus, ~8,5·10¹¹ combinaisons), stocké en SHA-256, valable 48 h,
**usage unique**. Un trigger refuse tout troisième membre, quel que soit le chemin d'écriture (même service role).

## 5. Notifications

1. Un insert (attention, photo, réponse, commentaire, souvenir) déclenche une fonction `security definer` qui crée
   une ligne `notifications` avec un texte du type « Marie pense à toi ❤️ ».
2. Un trigger appelle l'Edge Function `push` via `pg_net` (secret partagé stocké dans Vault).
3. La fonction lit les préférences du destinataire :
   - type désactivé → pas d'envoi ;
   - **mode travail** → seuls rappels et « On se retrouve » passent ;
   - **horaires silencieux** (fuseau du destinataire) → envoi sans son, `interruptionLevel: passive`, canal Android discret ;
   - **écran verrouillé** : contenu masqué si demandé ; les attentions **intimes** sont *toujours* masquées
     (« Tu as reçu quelque chose dans Rémi ❤️ ») sauf activation explicite.
4. Envoi : **Web Push** chiffré (VAPID, urgence basse en horaires silencieux) vers l'abonnement du navigateur
   (`profiles.web_push`), et/ou **Expo Push** vers le jeton natif. Les jetons ne sont lisibles par personne côté
   client (privilèges par colonne) ; l'app n'en connaît que la présence via `my_push_status()`.
5. Abonnement expiré (404 / 410) ou jeton invalide (`DeviceNotRegistered`) → effacé.

Sur iPhone, Web Push exige iOS 16.4+ et une app **ajoutée à l'écran d'accueil** ; l'autorisation se demande au
toucher d'un bouton (`PushCard`). Le service worker (`public/sw.js`) affiche la notification et, au toucher,
ouvre l'écran concerné. Il ne met rien en cache : aucune donnée ne reste sur le téléphone hors de l'app.

Aucune notification n'est générée par l'absence de réponse : il n'existe aucun job de relance. Les moments intimes du
calendrier ne déclenchent jamais de notification et n'apparaissent pas sur l'accueil.

## 6. Sécurité et vie privée

| Exigence | Mise en œuvre |
|---|---|
| Authentification | E-mail + mot de passe (aucun e-mail envoyé), création de compte limitée à deux adresses par hook serveur, inscriptions fermées une fois les deux comptes créés |
| Appairage unique | Code haché, 48 h, usage unique, 2 membres max (trigger) |
| Base privée | RLS sur toutes les tables, privilèges colonne par colonne, `anon` sans aucun droit |
| Photos | Buckets privés, chemins aléatoires, politiques Storage alignées sur la RLS (mode surprise jusqu'au fichier), URL signées 1 h, EXIF supprimés |
| Chiffrement | TLS 1.2+ en transit ; AES-256 au repos (Supabase) ; session locale chiffrée (Keychain/Keystore) |
| Biométrie | Verrouillage de l'app et des moments intimes |
| Export / suppression | Export JSON depuis l'app ; suppression définitive via Edge Function |
| Pas de pistage | Aucun SDK d'analyse ni de publicité ; permission `AD_ID` bloquée ; aucune géolocalisation (permissions bloquées, EXIF retirés) |
| IA | Aucune donnée transmise à un service d'IA |

Les règles sont couvertes par `supabase/tests/rls_test.sql` (31 vérifications : intrus, code réutilisé, troisième
membre, lecture anticipée des réponses, fichiers en mode surprise, humeur privée, absence de notification intime…).

### Étude : chiffrement de bout en bout (E2EE)
Aujourd'hui, les données sont chiffrées en transit et au repos, mais lisibles par l'hébergeur et par un
administrateur du projet. Pour les données les plus sensibles (journal intime, lettres, réponses intimes), la
cible recommandée est :

- **Primitives** : libsodium (`crypto_box` / XChaCha20-Poly1305), via `react-native-libsodium`.
- **Clés** : une paire X25519 par téléphone, clé privée dans le Keychain/Keystore (biométrie requise). Une **clé de
  couple** symétrique est échangée lors de l'appairage, idéalement **en personne par QR code**, pour exclure toute
  substitution de clé par le serveur.
- **Stockage** : colonnes `ciphertext` + `nonce` ; le serveur ne voit que des blobs. Les notifications liées restent
  génériques (le serveur ne connaît pas le contenu).
- **Contreparties** : pas de recherche ni de statistiques côté serveur sur ces champs ; la perte des deux téléphones
  rend les données illisibles → prévoir une **phrase de récupération** à conserver hors ligne.
- **Plan** : introduire l'E2EE avec le module « Journal intime », qui en est le premier bénéficiaire.

## 7. Périmètre livré et feuille de route

**V1 (ce dépôt)** : authentification, appairage privé, accueil personnalisé (salutation selon l'heure, compteur de
jours, prochaine date importante, photo du jour, phrase du jour sur 365 phrases originales, question du jour,
dernière attention, humeurs), 12 attentions + boutons personnalisés + animation à la réception + réponse instantanée,
notifications push configurables, photo du jour (appareil photo / galerie, légende, défis, réactions,
commentaires, mode surprise, calendrier, rétrospective mensuelle, « ce jour-là les années précédentes »),
calendrier partagé (9 catégories, photo, note, dates récurrentes, rappels), question du jour à révélation simultanée.
Également : Qui de nous deux ? (50 questions), Tu préfères ? (48 dilemmes), roulette des amoureux, espace
« On se retrouve » (9 émotions, 8 besoins, 5 messages de réconciliation), verrouillage biométrique, export,
suppression de compte.

**Prochaines étapes, dans l'ordre conseillé**
1. *Se parler* : petits mots, lettres d'amour, lettres « à ouvrir quand… », messages programmés (pg_cron),
   communication guidée en 6 étapes, mode pause accepté par les deux, messages vocaux.
2. *Journal intime* (avec E2EE, Face ID, révélation simultanée, statistiques facultatives sans objectif ni comparaison).
3. *Bucket list* (propositions, votes, budget, transformation en souvenir).
4. Jeux : Qui connaît le mieux l'autre, défis, compatibilité, rendez-vous mystère, blind test (plusieurs centaines de
   questions par catégorie, passage sans justification déjà pris en charge par `reveal_answers.skipped`).
5. Widgets iOS (compteur, photo du jour) et Live Activity pour les attentions.

Le moteur `reveal_answers` + `ChoiceGame` est générique : ajouter un jeu à révélation simultanée revient à ajouter
une valeur à la contrainte `game` et un fichier de contenu.
