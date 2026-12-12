-- =============================================================================
-- Rémi — stockage privé des photos
-- Chemins : <couple_id>/<user_id>/<uuid>.jpg  (noms aléatoires, non devinables)
-- Les buckets sont privés : l'accès passe uniquement par des URL signées
-- générées sous l'identité de l'utilisateur, donc soumises à ces politiques.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('daily-photos', 'daily-photos', false, 10485760, array['image/jpeg']),
  ('memories',     'memories',     false, 10485760, array['image/jpeg'])
on conflict (id) do nothing;

-- Photo du jour : on n'envoie que dans son propre dossier
create policy "daily-photos: envoi" on storage.objects for insert to authenticated
  with check (bucket_id = 'daily-photos'
              and (storage.foldername(name))[1] = public.my_couple_id()::text
              and (storage.foldername(name))[2] = auth.uid()::text);

-- Lecture : ses propres fichiers, ou ceux dont la ligne daily_photos est visible
-- (la sous-requête applique la RLS → le mode surprise est respecté jusqu'aux fichiers).
create policy "daily-photos: lecture" on storage.objects for select to authenticated
  using (bucket_id = 'daily-photos'
         and (storage.foldername(name))[1] = public.my_couple_id()::text
         and ((storage.foldername(name))[2] = auth.uid()::text
              or exists (select 1 from public.daily_photos p where p.storage_path = objects.name)));

create policy "daily-photos: suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'daily-photos' and (storage.foldername(name))[2] = auth.uid()::text
         and (storage.foldername(name))[1] = public.my_couple_id()::text);

-- Souvenirs (photos d'événements) : partagés au sein du couple
create policy "memories: envoi" on storage.objects for insert to authenticated
  with check (bucket_id = 'memories' and (storage.foldername(name))[1] = public.my_couple_id()::text
              and (storage.foldername(name))[2] = auth.uid()::text);
create policy "memories: lecture" on storage.objects for select to authenticated
  using (bucket_id = 'memories' and (storage.foldername(name))[1] = public.my_couple_id()::text);
create policy "memories: suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'memories' and (storage.foldername(name))[1] = public.my_couple_id()::text);
