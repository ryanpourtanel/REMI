-- =============================================================================
-- Rémi — schéma principal
-- Tout est rattaché à un « couple » de deux personnes au maximum.
-- La confidentialité repose sur Row Level Security (RLS), jamais sur le client.
-- =============================================================================

create extension if not exists pgcrypto with schema extensions;

-- -----------------------------------------------------------------------------
-- Couples & profils
-- -----------------------------------------------------------------------------
create table public.couples (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  created_by         uuid references auth.users(id) on delete set null,
  started_on         date,                         -- début de la relation
  surprise_mode      boolean not null default true, -- photo de l'autre révélée après avoir publié la sienne
  invite_code_hash   text,                         -- sha256 du code d'invitation (jamais le code en clair)
  invite_expires_at  timestamptz
);

create table public.profiles (
  id                   uuid primary key references auth.users(id) on delete cascade,
  couple_id            uuid references public.couples(id) on delete set null,
  display_name         text not null check (char_length(display_name) between 1 and 40),
  birthday             date,
  -- accord grammatical choisi par la personne (« fier » / « fière » / « fier·e »), jamais déduit du prénom
  agreement            text not null default 'n' check (agreement in ('m','f','n')),
  timezone             text not null default 'Europe/Paris',
  push_token           text,
  -- préférences : { "attention": true, "photo": true, "answer": true, "comment": true,
  --                 "event": true, "reminder": true, "intimate_on_lockscreen": false }
  notif_prefs          jsonb not null default '{}'::jsonb,
  quiet_start          time,                          -- horaires silencieux (heure locale)
  quiet_end            time,
  work_mode            boolean not null default false,
  lock_screen_private  boolean not null default false, -- masque le contenu sur l'écran verrouillé
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);
create index on public.profiles (couple_id);

-- Helpers RLS (security definer : évite la récursion des politiques)
create or replace function public.my_couple_id()
returns uuid language sql stable security definer set search_path = public as $$
  select couple_id from public.profiles where id = auth.uid()
$$;

create or replace function public.partner_id()
returns uuid language sql stable security definer set search_path = public as $$
  select p.id from public.profiles p
  where p.couple_id = public.my_couple_id() and p.id <> auth.uid()
  limit 1
$$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();

-- Jamais plus de deux personnes dans un couple, quel que soit le chemin d'écriture.
create or replace function public.enforce_two_members()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.couple_id is not null and (tg_op = 'INSERT' or new.couple_id is distinct from old.couple_id) then
    perform 1 from public.couples where id = new.couple_id for update;
    if (select count(*) from public.profiles where couple_id = new.couple_id and id <> new.id) >= 2 then
      raise exception 'Ce couple est déjà complet.' using errcode = 'P0001';
    end if;
  end if;
  return new;
end $$;
create trigger profiles_two_members before insert or update of couple_id on public.profiles
  for each row execute function public.enforce_two_members();

alter table public.couples  enable row level security;
alter table public.profiles enable row level security;

create policy "couple: lecture membres" on public.couples
  for select to authenticated using (id = public.my_couple_id());
create policy "couple: mise à jour membres" on public.couples
  for update to authenticated using (id = public.my_couple_id()) with check (id = public.my_couple_id());

create policy "profil: lecture soi + partenaire" on public.profiles
  for select to authenticated using (id = auth.uid() or couple_id = public.my_couple_id());
create policy "profil: création de soi" on public.profiles
  for insert to authenticated with check (id = auth.uid() and couple_id is null);
create policy "profil: mise à jour de soi" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Privilèges par colonne : le client ne peut jamais modifier couple_id ni les codes d'invitation.
revoke insert, update on public.profiles from anon, authenticated;
grant insert (id, display_name, timezone, birthday, agreement) on public.profiles to authenticated;
grant update (display_name, birthday, agreement, timezone, push_token, notif_prefs, quiet_start, quiet_end,
              work_mode, lock_screen_private) on public.profiles to authenticated;
revoke insert, update, delete on public.couples from anon, authenticated;
grant update (started_on, surprise_mode) on public.couples to authenticated;
revoke all on public.profiles, public.couples from anon;

-- -----------------------------------------------------------------------------
-- Appairage par invitation unique
-- -----------------------------------------------------------------------------
create or replace function public._new_invite_code()
returns text language plpgsql set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; -- sans 0/O/1/I/L
  bytes bytea := gen_random_bytes(8);
  code text := '';
begin
  for i in 0..7 loop
    code := code || substr(alphabet, (get_byte(bytes, i) % length(alphabet)) + 1, 1);
  end loop;
  return code;
end $$;

create or replace function public.create_couple(p_started_on date default null)
returns table (couple_id uuid, invite_code text, expires_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_code text := public._new_invite_code();
  v_couple uuid;
  v_exp timestamptz := now() + interval '48 hours';
begin
  if auth.uid() is null then raise exception 'Non authentifié.'; end if;
  if not exists (select 1 from profiles where id = auth.uid()) then
    raise exception 'Profil introuvable.';
  end if;
  if (select p.couple_id from profiles p where p.id = auth.uid()) is not null then
    raise exception 'Tu fais déjà partie d''un couple.';
  end if;

  insert into couples (created_by, started_on, invite_code_hash, invite_expires_at)
  values (auth.uid(), p_started_on, encode(digest(v_code, 'sha256'), 'hex'), v_exp)
  returning id into v_couple;

  update profiles set couple_id = v_couple where id = auth.uid();
  return query select v_couple, v_code, v_exp;
end $$;

create or replace function public.regenerate_invite()
returns table (invite_code text, expires_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
declare
  v_couple uuid := public.my_couple_id();
  v_code text := public._new_invite_code();
  v_exp timestamptz := now() + interval '48 hours';
begin
  if v_couple is null then raise exception 'Aucun couple.'; end if;
  if (select count(*) from profiles where profiles.couple_id = v_couple) >= 2 then
    raise exception 'Votre couple est déjà complet.';
  end if;
  update couples set invite_code_hash = encode(digest(v_code, 'sha256'), 'hex'), invite_expires_at = v_exp
  where id = v_couple;
  return query select v_code, v_exp;
end $$;

create or replace function public.join_couple(p_code text)
returns uuid language plpgsql security definer set search_path = public, extensions as $$
declare
  v_couple uuid;
begin
  if auth.uid() is null then raise exception 'Non authentifié.'; end if;
  if (select couple_id from profiles where id = auth.uid()) is not null then
    raise exception 'Tu fais déjà partie d''un couple.';
  end if;

  select id into v_couple from couples
  where invite_code_hash = encode(digest(upper(trim(p_code)), 'sha256'), 'hex')
    and invite_expires_at > now()
  for update;

  if v_couple is null then raise exception 'Code invalide ou expiré.'; end if;

  update profiles set couple_id = v_couple where id = auth.uid(); -- le trigger vérifie la limite de 2
  update couples set invite_code_hash = null, invite_expires_at = null where id = v_couple; -- usage unique
  return v_couple;
end $$;

revoke execute on function public._new_invite_code() from public, anon, authenticated;
revoke execute on function public.create_couple(date), public.regenerate_invite(), public.join_couple(text) from public, anon;
grant execute on function public.create_couple(date), public.regenerate_invite(), public.join_couple(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Attentions instantanées (et messages émotionnels / réconciliation)
-- -----------------------------------------------------------------------------
create table public.custom_attentions (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples(id) on delete cascade,
  created_by  uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji       text not null check (char_length(emoji) between 1 and 16),
  label       text not null check (char_length(label) between 1 and 60),
  created_at  timestamptz not null default now()
);

create table public.attentions (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples(id) on delete cascade,
  sender_id   uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  category    text not null default 'attention'
              check (category in ('attention', 'reaction', 'emotion', 'need', 'reconcile')),
  kind        text not null check (char_length(kind) <= 40),
  emoji       text not null check (char_length(emoji) <= 16),
  label       text not null check (char_length(label) <= 120),
  notif_text  text check (char_length(notif_text) <= 120), -- ex. « pense à toi »
  sensitive   boolean not null default false,             -- jamais en clair sur l'écran verrouillé par défaut
  reply_to    uuid references public.attentions(id) on delete set null,
  seen_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index on public.attentions (couple_id, created_at desc);

-- -----------------------------------------------------------------------------
-- Humeur quotidienne
-- -----------------------------------------------------------------------------
create table public.moods (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples(id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day         date not null,
  mood        text not null check (mood in ('happy','in_love','tired','stressed','sad','need_attention','need_calm','want_together')),
  note        text check (char_length(note) <= 140),
  shared      boolean not null default true,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, day)
);
create trigger moods_touch before update on public.moods for each row execute function public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Photo du jour
-- -----------------------------------------------------------------------------
create table public.daily_photos (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null default public.my_couple_id() references public.couples(id) on delete cascade,
  user_id       uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  day           date not null,
  storage_path  text not null unique,
  caption       text check (char_length(caption) <= 280),
  challenge     text check (char_length(challenge) <= 120),
  width         int,
  height        int,
  -- « MM-JJ » : retrouver les photos prises le même jour les années précédentes
  month_day     text generated always as (
                  lpad(extract(month from day)::int::text, 2, '0') || '-' || lpad(extract(day from day)::int::text, 2, '0')
                ) stored,
  created_at    timestamptz not null default now(),
  unique (user_id, day)
);
create index on public.daily_photos (couple_id, day desc);
create index on public.daily_photos (couple_id, month_day);

create or replace function public.i_posted_photo(p_day date)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.daily_photos where user_id = auth.uid() and day = p_day)
$$;

create table public.photo_comments (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples(id) on delete cascade,
  photo_id    uuid not null references public.daily_photos(id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  emoji       text check (char_length(emoji) <= 16),
  body        text check (char_length(body) <= 500),
  created_at  timestamptz not null default now(),
  check (emoji is not null or body is not null)
);
create index on public.photo_comments (photo_id, created_at);

-- -----------------------------------------------------------------------------
-- Calendrier : Notre histoire
-- -----------------------------------------------------------------------------
create table public.events (
  id               uuid primary key default gen_random_uuid(),
  couple_id        uuid not null default public.my_couple_id() references public.couples(id) on delete cascade,
  created_by       uuid default auth.uid() references public.profiles(id) on delete set null,
  title            text not null check (char_length(title) between 1 and 120),
  day              date not null,
  category         text not null check (category in ('romantic','photo','intimate','travel','date','birthday','surprise','project','milestone')),
  description      text check (char_length(description) <= 2000),
  note             smallint check (note between 1 and 5),
  photo_path       text,
  is_important     boolean not null default false,
  recurs_yearly    boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index on public.events (couple_id, day);
create trigger events_touch before update on public.events for each row execute function public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- Réponses à révélation simultanée (question du jour, jeux)
-- game : 'daily' (question du jour), 'who' (Qui de nous deux ?), 'wyr' (Tu préfères ?)
-- -----------------------------------------------------------------------------
create table public.reveal_answers (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null default public.my_couple_id() references public.couples(id) on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  game        text not null check (game in ('daily','who','wyr')),
  prompt_key  text not null check (char_length(prompt_key) <= 64),
  answer      text check (char_length(answer) <= 2000),
  skipped     boolean not null default false,
  created_at  timestamptz not null default now(),
  unique (user_id, game, prompt_key),
  check (skipped or answer is not null)
);
create index on public.reveal_answers (couple_id, game, prompt_key);

create or replace function public.i_answered(p_game text, p_key text)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.reveal_answers
                 where user_id = auth.uid() and game = p_game and prompt_key = p_key and not skipped)
$$;

-- Clés des questions auxquelles l'autre a répondu et pas moi (jamais le contenu des réponses).
create or replace function public.partner_answered_keys(p_game text)
returns table (prompt_key text) language sql stable security definer set search_path = public as $$
  select r.prompt_key from public.reveal_answers r
  where r.user_id = public.partner_id() and r.game = p_game and not r.skipped
    and not exists (select 1 from public.reveal_answers m
                    where m.user_id = auth.uid() and m.game = p_game and m.prompt_key = r.prompt_key)
$$;

-- -----------------------------------------------------------------------------
-- Notifications (boîte de réception + file d'envoi push)
-- Écrites uniquement par des triggers serveur.
-- -----------------------------------------------------------------------------
create table public.notifications (
  id            uuid primary key default gen_random_uuid(),
  couple_id     uuid not null references public.couples(id) on delete cascade,
  recipient_id  uuid not null references public.profiles(id) on delete cascade,
  sender_id     uuid references public.profiles(id) on delete set null,
  type          text not null check (type in ('attention','photo','comment','answer','reveal','event','reminder','note','game','talk')),
  title         text not null,
  body          text not null,
  sensitive     boolean not null default false,
  data          jsonb not null default '{}'::jsonb,
  read_at       timestamptz,
  pushed_at     timestamptz,
  push_status   text,
  created_at    timestamptz not null default now()
);
create index on public.notifications (recipient_id, created_at desc);

-- -----------------------------------------------------------------------------
-- RLS sur toutes les tables de contenu
-- -----------------------------------------------------------------------------
alter table public.custom_attentions enable row level security;
alter table public.attentions        enable row level security;
alter table public.moods             enable row level security;
alter table public.daily_photos      enable row level security;
alter table public.photo_comments    enable row level security;
alter table public.events            enable row level security;
alter table public.reveal_answers    enable row level security;
alter table public.notifications     enable row level security;

-- custom_attentions
create policy "ca: lecture" on public.custom_attentions for select to authenticated
  using (couple_id = public.my_couple_id());
create policy "ca: création" on public.custom_attentions for insert to authenticated
  with check (couple_id = public.my_couple_id() and created_by = auth.uid());
create policy "ca: suppression" on public.custom_attentions for delete to authenticated
  using (couple_id = public.my_couple_id() and created_by = auth.uid());

-- attentions
create policy "att: lecture" on public.attentions for select to authenticated
  using (couple_id = public.my_couple_id());
create policy "att: envoi" on public.attentions for insert to authenticated
  with check (couple_id = public.my_couple_id() and sender_id = auth.uid() and seen_at is null
              and public.partner_id() is not null);
create policy "att: marquer vu (destinataire)" on public.attentions for update to authenticated
  using (couple_id = public.my_couple_id() and sender_id <> auth.uid())
  with check (couple_id = public.my_couple_id());
revoke update on public.attentions from authenticated;
grant update (seen_at) on public.attentions to authenticated;

-- moods : partagée => visible par l'autre ; sinon strictement privée
create policy "mood: lecture" on public.moods for select to authenticated
  using (user_id = auth.uid() or (couple_id = public.my_couple_id() and shared));
create policy "mood: écriture" on public.moods for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.my_couple_id());
create policy "mood: mise à jour" on public.moods for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and couple_id = public.my_couple_id());
create policy "mood: suppression" on public.moods for delete to authenticated using (user_id = auth.uid());

-- daily_photos : mode surprise => la photo de l'autre n'est visible qu'après avoir publié la sienne
create policy "photo: lecture" on public.daily_photos for select to authenticated
  using (
    user_id = auth.uid()
    or (couple_id = public.my_couple_id()
        and (public.i_posted_photo(day)
             or not (select c.surprise_mode from public.couples c where c.id = daily_photos.couple_id)
             or day < current_date - 1))  -- les jours passés restent visibles
  );
create policy "photo: publication" on public.daily_photos for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.my_couple_id()
              and storage_path like public.my_couple_id()::text || '/' || auth.uid()::text || '/%');
create policy "photo: modifier sa légende" on public.daily_photos for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke update on public.daily_photos from authenticated;
grant update (caption) on public.daily_photos to authenticated;
create policy "photo: suppression" on public.daily_photos for delete to authenticated using (user_id = auth.uid());

-- photo_comments : visibles seulement si la photo l'est (la sous-requête applique la RLS de daily_photos)
create policy "com: lecture" on public.photo_comments for select to authenticated
  using (couple_id = public.my_couple_id()
         and exists (select 1 from public.daily_photos p where p.id = photo_comments.photo_id));
create policy "com: création" on public.photo_comments for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.my_couple_id()
              and exists (select 1 from public.daily_photos p where p.id = photo_comments.photo_id));
create policy "com: suppression" on public.photo_comments for delete to authenticated using (user_id = auth.uid());

-- events : souvenirs communs, modifiables par les deux
create policy "evt: lecture" on public.events for select to authenticated using (couple_id = public.my_couple_id());
create policy "evt: création" on public.events for insert to authenticated
  with check (couple_id = public.my_couple_id() and created_by = auth.uid());
create policy "evt: mise à jour" on public.events for update to authenticated
  using (couple_id = public.my_couple_id()) with check (couple_id = public.my_couple_id());
create policy "evt: suppression" on public.events for delete to authenticated using (couple_id = public.my_couple_id());
revoke update on public.events from authenticated;
grant update (title, day, category, description, note, photo_path, is_important, recurs_yearly) on public.events to authenticated;

-- reveal_answers : ma réponse toujours ; celle de l'autre seulement si j'ai répondu (révélation simultanée)
create policy "rep: lecture" on public.reveal_answers for select to authenticated
  using (user_id = auth.uid()
         or (couple_id = public.my_couple_id() and public.i_answered(game, prompt_key)));
create policy "rep: réponse" on public.reveal_answers for insert to authenticated
  with check (user_id = auth.uid() and couple_id = public.my_couple_id());
-- pas de mise à jour : une réponse donnée ne peut pas être modifiée après coup
revoke update on public.reveal_answers from authenticated;

-- notifications : seul le destinataire lit et marque comme lu
create policy "notif: lecture" on public.notifications for select to authenticated using (recipient_id = auth.uid());
create policy "notif: lu" on public.notifications for update to authenticated
  using (recipient_id = auth.uid()) with check (recipient_id = auth.uid());
revoke insert, update, delete on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

revoke all on all tables in schema public from anon;

-- -----------------------------------------------------------------------------
-- Temps réel (la diffusion respecte la RLS de chaque abonné)
-- -----------------------------------------------------------------------------
alter publication supabase_realtime add table
  public.attentions, public.custom_attentions, public.moods, public.daily_photos, public.photo_comments,
  public.events, public.reveal_answers, public.notifications, public.profiles, public.couples;
