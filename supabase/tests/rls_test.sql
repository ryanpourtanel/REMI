-- =============================================================================
-- Tests d'intégration des règles de sécurité (RLS, appairage, révélations).
-- Exécution : voir supabase/tests/run.sh (PostgreSQL local + stubs Supabase).
-- Chaque assertion lève une exception en cas d'échec.
-- =============================================================================
\set ON_ERROR_STOP 1

insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'ryan@example.test'),
  ('00000000-0000-0000-0000-00000000000b', 'marie@example.test'),
  ('00000000-0000-0000-0000-00000000000c', 'intrus@example.test');
insert into vault.decrypted_secrets values ('project_url', 'https://exemple.supabase.co'), ('push_webhook_secret', 's3cret');

create function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', p::text, false);
  execute 'set role authenticated';
end $$;
create function pg_temp.check(cond boolean, msg text) returns void language plpgsql as $$
begin
  if not cond then raise exception 'ÉCHEC : %', msg; end if;
  raise notice 'ok — %', msg;
end $$;

-- Ryan crée son profil et la bulle --------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.profiles (id, display_name, agreement) values (auth.uid(), 'Ryan', 'm');
create temp table invite as select * from public.create_couple('2023-06-14');
grant select on invite to authenticated;
select pg_temp.check((select length(invite_code) = 8 from invite), 'code d''invitation à 8 caractères');
select pg_temp.check((select invite_code_hash is null from public.couples) is not true, 'le code est stocké haché');

-- Un profil ne peut pas s'attribuer un couple lui-même
do $$ begin
  update public.profiles set couple_id = null where id = auth.uid();
  raise exception 'ÉCHEC : couple_id modifiable par le client';
exception when insufficient_privilege then raise notice 'ok — couple_id non modifiable par le client';
end $$;
reset role;

-- L'intrus ------------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
insert into public.profiles (id, display_name) values (auth.uid(), 'Intrus');
select pg_temp.check((select count(*) from public.profiles) = 1, 'l''intrus ne voit que son propre profil');
select pg_temp.check((select count(*) from public.couples) = 0, 'l''intrus ne voit aucun couple');
do $$ begin
  perform public.join_couple('AAAAAAAA');
  raise exception 'ÉCHEC : un mauvais code a été accepté';
exception when raise_exception then raise notice 'ok — mauvais code refusé';
end $$;
reset role;

-- Marie rejoint avec le code --------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
insert into public.profiles (id, display_name, agreement) values (auth.uid(), 'Marie', 'f');
select public.join_couple(lower((select invite_code from invite)));
select pg_temp.check((select count(*) from public.profiles) = 2, 'Marie voit les deux profils de la bulle');
reset role;

-- Le code est à usage unique, et un couple ne dépasse jamais deux personnes ---------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
do $$ begin
  perform public.join_couple((select invite_code from invite));
  raise exception 'ÉCHEC : code réutilisé';
exception when raise_exception then raise notice 'ok — code à usage unique';
end $$;
reset role;
do $$ begin
  update public.profiles set couple_id = (select couple_id from invite) where display_name = 'Intrus';
  raise exception 'ÉCHEC : troisième membre accepté';
exception when raise_exception then raise notice 'ok — jamais plus de deux membres (même en service)';
end $$;

-- Attention instantanée → notification + appel push ----------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.attentions (kind, emoji, label, notif_text) values ('think', '❤️', 'Je pense à toi', 'pense à toi');
insert into public.attentions (kind, emoji, label, notif_text, sensitive) values ('desire', '😏', 'J''ai envie de toi', 'a envie de toi', true);
select pg_temp.check((select count(*) from public.notifications) = 0, 'Ryan ne lit pas les notifications de Marie');
reset role;
select pg_temp.check((select body from public.notifications where type = 'attention' order by created_at limit 1) = 'Ryan pense à toi ❤️',
  'notification « Ryan pense à toi ❤️ »');
select pg_temp.check((select sensitive from public.notifications where body like '%envie%'), 'attention intime marquée sensible');
select pg_temp.check((select count(*) from net.calls) = 2, 'Edge Function push appelée pour chaque notification');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from public.notifications) = 2, 'Marie lit ses notifications');
do $$ begin
  update public.attentions set label = 'modifié';
  raise exception 'ÉCHEC : contenu d''une attention modifiable';
exception when insufficient_privilege then raise notice 'ok — une attention reçue ne peut pas être modifiée';
end $$;
update public.attentions set seen_at = now();
select pg_temp.check((select count(*) from public.attentions where seen_at is not null) = 2, 'Marie marque les attentions comme vues');
reset role;

select pg_temp.as_user('00000000-0000-0000-0000-00000000000c');
select pg_temp.check((select count(*) from public.attentions) = 0, 'l''intrus ne voit aucune attention');
do $$ begin
  insert into public.attentions (kind, emoji, label, couple_id) values ('x', '❤️', 'x', (select couple_id from invite));
  raise exception 'ÉCHEC : l''intrus a écrit dans la bulle';
exception when insufficient_privilege or check_violation or not_null_violation then raise notice 'ok — l''intrus ne peut pas écrire dans la bulle';
end $$;
reset role;

-- Question du jour : révélation simultanée -------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.reveal_answers (game, prompt_key, answer) values ('daily', '2026-12-12', 'Notre voyage à Lisbonne');
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from public.reveal_answers) = 0, 'la réponse de Ryan reste secrète tant que Marie n''a pas répondu');
select pg_temp.check((select count(*) from public.partner_answered_keys('daily')) = 1, 'Marie sait seulement que Ryan a répondu');
insert into public.reveal_answers (game, prompt_key, answer) values ('daily', '2026-12-12', 'Le premier café ensemble');
select pg_temp.check((select count(*) from public.reveal_answers) = 2, 'les deux réponses sont révélées ensemble');
do $$ begin
  update public.reveal_answers set answer = 'changée';
  raise exception 'ÉCHEC : réponse modifiable après révélation';
exception when insufficient_privilege then raise notice 'ok — une réponse donnée est définitive';
end $$;
reset role;
select pg_temp.check((select count(*) from public.notifications where type = 'reveal') = 2, 'les deux reçoivent « Vos deux réponses sont prêtes »');

-- Photo du jour en mode surprise ------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.daily_photos (day, storage_path)
values (current_date, (select couple_id from invite)::text || '/00000000-0000-0000-0000-00000000000a/p1.jpg');
do $$ begin
  insert into public.daily_photos (day, storage_path) values (current_date - 3, 'autre-couple/x/p.jpg');
  raise exception 'ÉCHEC : chemin de stockage hors du dossier personnel accepté';
exception when insufficient_privilege then raise notice 'ok — chemin de stockage restreint au dossier personnel';
end $$;
reset role;
insert into storage.objects (bucket_id, name)
values ('daily-photos', (select couple_id from invite)::text || '/00000000-0000-0000-0000-00000000000a/p1.jpg');

select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from public.daily_photos) = 0, 'mode surprise : photo de Ryan cachée avant de publier');
select pg_temp.check((select count(*) from storage.objects) = 0, 'mode surprise : fichier inaccessible aussi dans le stockage');
insert into public.daily_photos (day, storage_path)
values (current_date, (select couple_id from invite)::text || '/00000000-0000-0000-0000-00000000000b/p2.jpg');
select pg_temp.check((select count(*) from public.daily_photos) = 2, 'après publication, les deux photos sont visibles');
select pg_temp.check((select count(*) from storage.objects) = 1, 'le fichier de Ryan devient accessible');
reset role;

-- Humeur privée ----------------------------------------------------------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.moods (day, mood, shared) values (current_date, 'tired', false);
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
select pg_temp.check((select count(*) from public.moods) = 0, 'une humeur non partagée reste privée');
reset role;

-- Calendrier : un moment intime ne déclenche jamais de notification -------------------------
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
insert into public.events (title, day, category) values ('Soirée à deux', current_date, 'intimate');
insert into public.events (title, day, category, is_important) values ('Concert', current_date + 10, 'date', true);
reset role;
select pg_temp.check((select count(*) from public.notifications where type = 'event') = 1, 'pas de notification pour un moment intime');

select public.send_date_reminders();
select pg_temp.check(true, 'rappels de dates exécutés sans erreur');

-- Version web : les jetons de notification ne sont jamais lisibles par le client -------------
reset role;
update public.profiles set push_token = 'ExponentPushToken[secret]', web_push = '{"endpoint":"https://x"}' where display_name = 'Ryan';
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  perform push_token from public.profiles;
  raise exception 'ÉCHEC : jeton push lisible';
exception when insufficient_privilege then raise notice 'ok — le jeton push du partenaire est illisible';
end $$;
do $$ begin
  perform web_push from public.profiles;
  raise exception 'ÉCHEC : abonnement web lisible';
exception when insufficient_privilege then raise notice 'ok — l''abonnement Web Push est illisible';
end $$;
select pg_temp.check((select count(*) from public.profiles) = 2, 'les profils restent lisibles (colonnes autorisées)');
update public.profiles set web_push = '{"endpoint":"https://y"}' where id = auth.uid();
select pg_temp.check((select web from public.my_push_status()), 'chacun enregistre son abonnement et connaît son état');
reset role;

select 'TOUS LES TESTS SONT PASSÉS' as resultat;
