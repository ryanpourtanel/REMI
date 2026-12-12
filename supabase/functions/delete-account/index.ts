// Edge Function « delete-account » — suppression définitive des données personnelles.
// Appelée par l'utilisateur authentifié lui-même (JWT vérifié).
// Supprime : ses photos (stockage + lignes), réponses, humeurs, attentions, commentaires, profil, compte.
// Les souvenirs communs du calendrier restent pour le partenaire (auteur anonymisé),
// sauf si plus personne n'est dans le couple : tout le couple est alors supprimé.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// deno-lint-ignore no-explicit-any
async function removeFolder(admin: SupabaseClient<any, any, any>, bucket: string, prefix: string) {
  for (;;) {
    const { data } = await admin.storage.from(bucket).list(prefix, { limit: 100 });
    if (!data || data.length === 0) return;
    await admin.storage.from(bucket).remove(data.map((f) => `${prefix}/${f.name}`));
    if (data.length < 100) return;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const url = Deno.env.get('SUPABASE_URL')!;
  const authHeader = req.headers.get('Authorization') ?? '';
  const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: { user } } = await userClient.auth.getUser();
  if (!user) return new Response('Unauthorized', { status: 401, headers: cors });

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  const { data: profile } = await admin.from('profiles').select('couple_id').eq('id', user.id).single();
  const coupleId = profile?.couple_id as string | undefined;

  if (coupleId) {
    await removeFolder(admin, 'daily-photos', `${coupleId}/${user.id}`);
    await removeFolder(admin, 'memories', `${coupleId}/${user.id}`);
  }

  // La suppression du compte supprime le profil (cascade) puis toutes ses lignes (cascade).
  const { error } = await admin.auth.admin.deleteUser(user.id);
  if (error) return new Response(error.message, { status: 500, headers: cors });

  if (coupleId) {
    const { count } = await admin.from('profiles').select('id', { count: 'exact', head: true }).eq('couple_id', coupleId);
    if (!count) {
      // Plus personne : on efface aussi tous les fichiers restants et le couple.
      const { data: folders } = await admin.storage.from('memories').list(coupleId);
      for (const f of folders ?? []) await removeFolder(admin, 'memories', `${coupleId}/${f.name}`);
      await admin.from('couples').delete().eq('id', coupleId);
    }
  }

  return new Response(JSON.stringify({ ok: true }), { headers: { ...cors, 'Content-Type': 'application/json' } });
});
