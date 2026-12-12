-- =============================================================================
-- Rémi — version web (PWA) : abonnements Web Push + jetons illisibles côté client
-- =============================================================================

alter table public.profiles add column if not exists web_push jsonb; -- PushSubscription.toJSON()

grant update (web_push) on public.profiles to authenticated;

-- Les jetons de notification ne sont jamais lisibles par le client (ni le sien, ni celui de l'autre) :
-- on retire la lecture globale et on ne rend lisibles que les colonnes utiles.
revoke select on public.profiles from authenticated;
grant select (id, couple_id, display_name, birthday, agreement, timezone, notif_prefs,
              quiet_start, quiet_end, work_mode, lock_screen_private, created_at, updated_at)
  on public.profiles to authenticated;

create or replace function public.my_push_status()
returns table (native boolean, web boolean)
language sql stable security definer set search_path = public as $$
  select push_token is not null, web_push is not null from public.profiles where id = auth.uid()
$$;
revoke execute on function public.my_push_status() from public, anon;
grant execute on function public.my_push_status() to authenticated;

-- Le temps réel diffuse des lignes entières : on n'y expose plus les profils.
-- L'arrivée du partenaire reste détectée via la table couples (le code d'invitation y est effacé).
alter publication supabase_realtime drop table public.profiles;
