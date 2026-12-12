// Edge Function « push » — appelée par le trigger public.dispatch_push (pg_net).
// Envoie la notification via le service Expo Push en respectant les réglages du destinataire.
import { createClient } from 'npm:@supabase/supabase-js@2';

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

type Prefs = Record<string, boolean | undefined>;

const PRIVATE_BODY = 'Tu as reçu quelque chose dans Rémi ❤️';

function minutesInZone(date: Date, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(date);
  const h = Number(parts.find((p) => p.type === 'hour')?.value ?? 0) % 24;
  const m = Number(parts.find((p) => p.type === 'minute')?.value ?? 0);
  return h * 60 + m;
}

function toMinutes(t: string | null): number | null {
  if (!t) return null;
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
}

function inQuietHours(now: number, start: number | null, end: number | null): boolean {
  if (start === null || end === null || start === end) return false;
  return start < end ? now >= start && now < end : now >= start || now < end; // plage passant minuit
}

// Types importants qui passent même en mode travail
const WORK_MODE_ALLOWED = new Set(['reminder', 'talk']);

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 });

  const secret = Deno.env.get('PUSH_WEBHOOK_SECRET');
  if (!secret || req.headers.get('x-remi-secret') !== secret) {
    return new Response('Unauthorized', { status: 401 });
  }

  const { notification_id } = await req.json().catch(() => ({}));
  if (typeof notification_id !== 'string') return new Response('Bad request', { status: 400 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  const { data: n, error } = await admin
    .from('notifications')
    .select('id, recipient_id, type, title, body, data, sensitive, pushed_at')
    .eq('id', notification_id)
    .single();
  if (error || !n) return new Response('Not found', { status: 404 });
  if (n.pushed_at) return new Response('Already sent', { status: 200 });

  const { data: profile } = await admin
    .from('profiles')
    .select('push_token, notif_prefs, quiet_start, quiet_end, work_mode, lock_screen_private, timezone')
    .eq('id', n.recipient_id)
    .single();

  const setStatus = (push_status: string, pushed = false) =>
    admin
      .from('notifications')
      .update({ push_status, ...(pushed ? { pushed_at: new Date().toISOString() } : {}) })
      .eq('id', n.id);

  if (!profile?.push_token) {
    await setStatus('no_token');
    return new Response('No token', { status: 200 });
  }

  const prefs = (profile.notif_prefs ?? {}) as Prefs;
  if (prefs[n.type] === false) {
    await setStatus('disabled_by_user');
    return new Response('Disabled', { status: 200 });
  }

  if (profile.work_mode && !WORK_MODE_ALLOWED.has(n.type)) {
    await setStatus('work_mode');
    return new Response('Work mode', { status: 200 });
  }

  const now = minutesInZone(new Date(), profile.timezone || 'Europe/Paris');
  const quiet = inQuietHours(now, toMinutes(profile.quiet_start), toMinutes(profile.quiet_end));

  // Confidentialité : contenu masqué si demandé, et toujours pour l'intime sauf choix explicite.
  const hideContent = profile.lock_screen_private || (n.sensitive && prefs.intimate_on_lockscreen !== true);
  const body = hideContent ? PRIVATE_BODY : n.body;

  const message = {
    to: profile.push_token,
    title: n.title,
    body,
    data: { ...(n.data ?? {}), notification_id: n.id, type: n.type },
    sound: quiet ? undefined : 'default',
    priority: quiet ? 'normal' : 'high',
    // iOS : en horaires silencieux, livrée discrètement dans le centre de notifications
    interruptionLevel: quiet ? 'passive' : 'active',
    channelId: quiet ? 'quiet' : 'default',
  };

  const res = await fetch(EXPO_PUSH_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(message),
  });
  const json = await res.json().catch(() => null);
  const ticket = json?.data;

  if (ticket?.status === 'error') {
    if (ticket.details?.error === 'DeviceNotRegistered') {
      await admin.from('profiles').update({ push_token: null }).eq('id', n.recipient_id);
    }
    await setStatus(`error:${ticket.details?.error ?? ticket.message ?? 'unknown'}`);
    return new Response('Push error', { status: 200 });
  }

  await setStatus(quiet ? 'sent_quiet' : 'sent', true);
  return new Response('OK', { status: 200 });
});
