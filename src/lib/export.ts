import { todayKey } from './dates';
import { saveAndShare } from './files';
import { supabase } from './supabase';

const TABLES = [
  'profiles',
  'couples',
  'attentions',
  'custom_attentions',
  'moods',
  'daily_photos',
  'photo_comments',
  'events',
  'reveal_answers',
] as const;

/**
 * Export de nos souvenirs : toutes les données visibles par la personne connectée (la RLS s'applique)
 * dans un fichier JSON, avec des liens de téléchargement des photos valables 7 jours.
 */
export async function exportOurData(): Promise<void> {
  const out: Record<string, unknown> = { app: 'Rémi', exported_at: new Date().toISOString() };

  for (const table of TABLES) {
    const columns = table === 'profiles' ? 'id, couple_id, display_name, birthday, agreement, timezone, created_at' : '*';
    const { data, error } = await supabase.from(table).select(columns);
    if (error) throw error;
    out[table] = data;
  }

  const links: Record<string, string> = {};
  const sign = async (bucket: 'daily-photos' | 'memories', paths: string[]) => {
    if (paths.length === 0) return;
    const { data } = await supabase.storage.from(bucket).createSignedUrls(paths, 60 * 60 * 24 * 7);
    for (const d of data ?? []) if (d.path && d.signedUrl) links[`${bucket}/${d.path}`] = d.signedUrl;
  };
  await sign(
    'daily-photos',
    ((out.daily_photos as { storage_path: string }[]) ?? []).map((p) => p.storage_path),
  );
  await sign(
    'memories',
    ((out.events as { photo_path: string | null }[]) ?? []).flatMap((e) => (e.photo_path ? [e.photo_path] : [])),
  );
  out.photo_links_valid_7_days = links;

  await saveAndShare(`remi-souvenirs-${todayKey()}.json`, JSON.stringify(out, null, 2), 'application/json');
}

/** Suppression définitive du compte et des données personnelles (Edge Function « delete-account »). */
export async function deleteMyAccount(): Promise<void> {
  const { error } = await supabase.functions.invoke('delete-account', { method: 'POST' });
  if (error) throw error;
  await supabase.auth.signOut();
}
