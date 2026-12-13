-- Privilèges explicites du rôle « authenticated ».
-- Les nouveaux projets Supabase ne donnent plus automatiquement SELECT / INSERT / UPDATE / DELETE
-- sur les tables du schéma public : sans cette migration, l'app ne peut rien lire.
-- On accorde le socle, puis on réapplique exactement les restrictions des migrations précédentes.
-- Les politiques RLS restent la barrière principale : un privilège ne donne accès qu'aux lignes autorisées.

grant select, insert, update, delete on all tables in schema public to authenticated;
revoke all on all tables in schema public from anon;

-- profiles : lecture des seules colonnes sûres, écriture des seules colonnes modifiables
revoke select, insert, update, delete on public.profiles from authenticated;
grant select (id, couple_id, display_name, birthday, agreement, timezone, notif_prefs,
              quiet_start, quiet_end, work_mode, lock_screen_private, created_at, updated_at)
  on public.profiles to authenticated;
grant insert (id, display_name, timezone, birthday, agreement) on public.profiles to authenticated;
grant update (display_name, birthday, agreement, timezone, push_token, web_push, notif_prefs,
              quiet_start, quiet_end, work_mode, lock_screen_private) on public.profiles to authenticated;

-- couples : création et appairage uniquement via les fonctions dédiées
revoke insert, update, delete on public.couples from authenticated;
grant update (started_on, surprise_mode) on public.couples to authenticated;

revoke update on public.attentions from authenticated;
grant update (seen_at) on public.attentions to authenticated;

revoke update on public.daily_photos from authenticated;
grant update (caption) on public.daily_photos to authenticated;

revoke update on public.events from authenticated;
grant update (title, day, category, description, note, photo_path, is_important, recurs_yearly)
  on public.events to authenticated;

-- Une réponse donnée ne se modifie plus
revoke update on public.reveal_answers from authenticated;

-- Les notifications sont créées par la base ; le client peut seulement les marquer comme lues
revoke insert, update, delete on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;
