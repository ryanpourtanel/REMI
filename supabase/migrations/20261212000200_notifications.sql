-- =============================================================================
-- Rémi — notifications
-- 1. Des triggers créent une ligne dans public.notifications (boîte de réception).
-- 2. Un trigger sur public.notifications appelle l'Edge Function « push » via pg_net.
-- 3. L'Edge Function applique préférences, horaires silencieux, mode travail et
--    confidentialité écran verrouillé, puis envoie via le service Expo Push.
-- Aucune relance n'est jamais envoyée parce que l'autre n'a pas répondu.
-- =============================================================================

create extension if not exists pg_net with schema extensions;

create or replace function public._display_name(p_id uuid)
returns text language sql stable security definer set search_path = public as $$
  select display_name from public.profiles where id = p_id
$$;

create or replace function public._partner_of(p_user uuid)
returns uuid language sql stable security definer set search_path = public as $$
  select p2.id from public.profiles p1
  join public.profiles p2 on p2.couple_id = p1.couple_id and p2.id <> p1.id
  where p1.id = p_user limit 1
$$;

create or replace function public._notify(
  p_couple uuid, p_recipient uuid, p_sender uuid, p_type text,
  p_body text, p_data jsonb default '{}'::jsonb, p_sensitive boolean default false
) returns void language plpgsql security definer set search_path = public as $$
begin
  if p_recipient is null then return; end if;
  insert into public.notifications (couple_id, recipient_id, sender_id, type, title, body, data, sensitive)
  values (p_couple, p_recipient, p_sender, p_type, 'Rémi', p_body, p_data, p_sensitive);
end $$;

-- Attention reçue --------------------------------------------------------------
create or replace function public.on_attention_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_name text := public._display_name(new.sender_id);
  v_body text;
begin
  v_body := case
    when new.category = 'reaction' then v_name || ' a répondu ' || new.emoji
    when new.category in ('emotion', 'need') then v_name || ' aimerait te dire quelque chose 🤍'
    when new.category = 'reconcile' then v_name || ' : « ' || new.label || ' » ' || new.emoji
    when new.notif_text is not null then v_name || ' ' || new.notif_text || ' ' || new.emoji
    else v_name || ' : ' || new.label || ' ' || new.emoji
  end;
  perform public._notify(new.couple_id, public._partner_of(new.sender_id), new.sender_id,
    case when new.category in ('emotion','need','reconcile') then 'talk' else 'attention' end,
    v_body, jsonb_build_object('attention_id', new.id, 'route', '/'), new.sensitive);
  return new;
end $$;
create trigger attentions_notify after insert on public.attentions
  for each row execute function public.on_attention_insert();

-- Nouvelle photo -----------------------------------------------------------------
create or replace function public.on_photo_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  perform public._notify(new.couple_id, public._partner_of(new.user_id), new.user_id, 'photo',
    public._display_name(new.user_id) || ' a partagé un petit morceau de sa journée.',
    jsonb_build_object('photo_id', new.id, 'day', new.day, 'route', '/souvenirs'));
  return new;
end $$;
create trigger photos_notify after insert on public.daily_photos
  for each row execute function public.on_photo_insert();

-- Réaction / commentaire sur une photo ---------------------------------------------
create or replace function public.on_comment_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_owner uuid;
begin
  select user_id into v_owner from public.daily_photos where id = new.photo_id;
  if v_owner is not null and v_owner <> new.user_id then
    perform public._notify(new.couple_id, v_owner, new.user_id, 'comment',
      public._display_name(new.user_id) || case when new.body is null
        then ' a réagi à ta photo ' || coalesce(new.emoji, '')
        else ' a commenté ta photo.' end,
      jsonb_build_object('photo_id', new.photo_id, 'route', '/photo/' || new.photo_id));
  end if;
  return new;
end $$;
create trigger comments_notify after insert on public.photo_comments
  for each row execute function public.on_comment_insert();

-- Réponses : invitation, puis révélation simultanée ---------------------------------
create or replace function public.on_answer_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_partner uuid := public._partner_of(new.user_id);
  v_partner_done boolean;
  v_route text := case new.game when 'daily' then '/game/daily' when 'who' then '/game/who' else '/game/wyr' end;
begin
  if new.skipped then return new; end if;
  select exists (select 1 from public.reveal_answers
                 where user_id = v_partner and game = new.game and prompt_key = new.prompt_key and not skipped)
    into v_partner_done;

  if v_partner_done then
    perform public._notify(new.couple_id, v_partner, new.user_id, 'reveal',
      'Vos deux réponses sont prêtes à être découvertes.',
      jsonb_build_object('game', new.game, 'key', new.prompt_key, 'route', v_route));
    perform public._notify(new.couple_id, new.user_id, v_partner, 'reveal',
      'Vos deux réponses sont prêtes à être découvertes.',
      jsonb_build_object('game', new.game, 'key', new.prompt_key, 'route', v_route, 'silent', true));
  elsif new.game = 'daily' then
    perform public._notify(new.couple_id, v_partner, new.user_id, 'answer',
      public._display_name(new.user_id) || ' a répondu à la question du jour.',
      jsonb_build_object('game', new.game, 'key', new.prompt_key, 'route', v_route));
  end if;
  return new;
end $$;
create trigger answers_notify after insert on public.reveal_answers
  for each row execute function public.on_answer_insert();

-- Nouveau souvenir dans le calendrier (jamais pour les moments intimes) ---------------
create or replace function public.on_event_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.category <> 'intimate' then
    perform public._notify(new.couple_id, public._partner_of(new.created_by), new.created_by, 'event',
      public._display_name(new.created_by) || ' a ajouté « ' || new.title || ' » à votre histoire.',
      jsonb_build_object('event_id', new.id, 'route', '/souvenirs'));
  end if;
  return new;
end $$;
create trigger events_notify after insert on public.events
  for each row execute function public.on_event_insert();

-- -----------------------------------------------------------------------------
-- Envoi push : appel de l'Edge Function pour chaque notification créée.
-- Secrets lus dans Supabase Vault (voir docs/DEPLOIEMENT.md) :
--   project_url          → https://<ref>.supabase.co
--   push_webhook_secret  → secret partagé avec l'Edge Function (PUSH_WEBHOOK_SECRET)
-- -----------------------------------------------------------------------------
create or replace function public.dispatch_push()
returns trigger language plpgsql security definer set search_path = public, extensions as $$
declare
  v_url text;
  v_secret text;
begin
  if coalesce((new.data ->> 'silent')::boolean, false) then return new; end if;
  select decrypted_secret into v_url from vault.decrypted_secrets where name = 'project_url';
  select decrypted_secret into v_secret from vault.decrypted_secrets where name = 'push_webhook_secret';
  if v_url is null or v_secret is null then
    update public.notifications set push_status = 'not_configured' where id = new.id;
    return new;
  end if;
  perform net.http_post(
    url     := v_url || '/functions/v1/push',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-remi-secret', v_secret),
    body    := jsonb_build_object('notification_id', new.id)
  );
  return new;
end $$;
create trigger notifications_dispatch after insert on public.notifications
  for each row execute function public.dispatch_push();

revoke execute on function public._notify(uuid, uuid, uuid, text, text, jsonb, boolean),
  public._display_name(uuid), public._partner_of(uuid), public.dispatch_push()
  from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- Rappels de dates importantes (chaque matin, via pg_cron)
-- Anniversaire de couple, anniversaires de naissance, événements importants.
-- -----------------------------------------------------------------------------
create or replace function public.send_date_reminders()
returns void language plpgsql security definer set search_path = public as $$
declare
  r record;
  v_today date := (now() at time zone 'Europe/Paris')::date;
begin
  -- Anniversaire de la relation
  for r in
    select c.id as couple_id, c.started_on, p.id as recipient
    from public.couples c join public.profiles p on p.couple_id = c.id
    where c.started_on is not null
      and extract(month from c.started_on) = extract(month from v_today)
      and extract(day from c.started_on) = extract(day from v_today)
      and c.started_on < v_today
  loop
    perform public._notify(r.couple_id, r.recipient, null, 'reminder',
      'Joyeux anniversaire à vous deux ❤️ ' || (extract(year from v_today) - extract(year from r.started_on))::int || ' an(s) aujourd''hui.',
      jsonb_build_object('route', '/'));
  end loop;

  -- Anniversaire de naissance du partenaire (on prévient l'autre la veille)
  for r in
    select p.couple_id, p.display_name, partner.id as recipient
    from public.profiles p
    join public.profiles partner on partner.couple_id = p.couple_id and partner.id <> p.id
    where p.birthday is not null
      and extract(month from p.birthday) = extract(month from v_today + 1)
      and extract(day from p.birthday) = extract(day from v_today + 1)
  loop
    perform public._notify(r.couple_id, r.recipient, null, 'reminder',
      'Demain, c''est l''anniversaire de ' || r.display_name || ' 🎂', jsonb_build_object('route', '/monde'));
  end loop;

  -- Événements importants du jour (hors moments intimes)
  for r in
    select e.couple_id, e.title, e.id, p.id as recipient
    from public.events e join public.profiles p on p.couple_id = e.couple_id
    where e.is_important and e.category <> 'intimate'
      and (e.day = v_today
           or (e.recurs_yearly and e.day < v_today
               and extract(month from e.day) = extract(month from v_today)
               and extract(day from e.day) = extract(day from v_today)))
  loop
    perform public._notify(r.couple_id, r.recipient, null, 'reminder',
      'Aujourd''hui : ' || r.title || ' ✨', jsonb_build_object('event_id', r.id, 'route', '/souvenirs'));
  end loop;
end $$;
revoke execute on function public.send_date_reminders() from public, anon, authenticated;

-- À exécuter une fois pg_cron activé (Dashboard → Database → Extensions → pg_cron) :
--   select cron.schedule('remi-date-reminders', '0 8 * * *', $$select public.send_date_reminders()$$);
