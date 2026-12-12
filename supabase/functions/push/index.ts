// Edge Function « push » — appelée par le trigger public.dispatch_push (pg_net).
// Envoie la notification en respectant les réglages du destinataire :
//  - version web (PWA) : Web Push standard, signé avec les clés VAPID ;
//  - app native éventuelle : service Expo Push.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const VAPID_PUBLIC_KEY = Deno.env.get('VAPID_PUBLIC_KEY');
const VAPID_PRIVATE_KEY = Deno.env.get('VAPID_PRIVATE_KEY');
const VAPID_SUBJECT = Deno.env.get('VAPID_SUBJECT') ?? 'mailto:contact@example.com';
if (VAPID_PUBLIC_KEY && VAPID_PRIVATE_KEY) webpush.setVapidDetails(VAPID_SUBJECT, VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);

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
    .select('push_token, web_push, notif_prefs, quiet_start, quiet_end, work_mode, lock_screen_private, timezone')
    .eq('id', n.recipient_id)
    .single();

  const setStatus = (push_status: string, pushed = false) =>
    admin
      .from('notifications')
      .update({ push_status, ...(pushed ? { pushed_at: new Date().toISOString() } : {}) })
      .eq('id', n.id);

  if (!profile?.push_token && !profile?.web_push) {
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

  const route = typeof n.data?.route === 'string' ? n.data.route : '/';
  const statuses: string[] = [];

  // --- Web Push (PWA) ---
  if (profile.web_push) {
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
      statuses.push('web:vapid_missing');
    } else {
      try {
        await webpush.sendNotification(
          profile.web_push,
          JSON.stringify({ title: n.title, body, route, tag: n.type, silent: quiet }),
          { TTL: 60 * 60 * 24, urgency: quiet ? 'low' : 'high' },
        );
        statuses.push(quiet ? 'web:sent_quiet' : 'web:sent');
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        if (code === 404 || code === 410) {
          await admin.from('profiles').update({ web_push: null }).eq('id', n.recipient_id); // abonnement expiré
        }
        statuses.push(`web:error:${code ?? 'unknown'}`);
      }
    }
  }

  // --- Expo Push (app native) ---
  if (profile.push_token) {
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
    const ticket = (await res.json().catch(() => null))?.data;
    if (ticket?.status === 'error') {
      if (ticket.details?.error === 'DeviceNotRegistered') {
        await admin.from('profiles').update({ push_token: null }).eq('id', n.recipient_id);
      }
      statuses.push(`native:error:${ticket.details?.error ?? ticket.message ?? 'unknown'}`);
    } else {
      statuses.push(quiet ? 'native:sent_quiet' : 'native:sent');
    }
  }

  const delivered = statuses.some((st) => st.includes(':sent'));
  await setStatus(statuses.join(' '), delivered);
  return new Response('OK', { status: 200 });
});
