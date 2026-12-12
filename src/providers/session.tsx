import type { Session } from '@supabase/supabase-js';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { supabase } from '@/lib/supabase';
import type { Couple, Profile } from '@/lib/types';

export type SessionStatus = 'loading' | 'error' | 'signed_out' | 'needs_profile' | 'needs_couple' | 'waiting_partner' | 'ready';

interface SessionContextValue {
  status: SessionStatus;
  session: Session | null;
  userId: string | null;
  me: Profile | null;
  partner: Profile | null;
  couple: Couple | null;
  error: unknown;
  refresh: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextValue | null>(null);

const PROFILE_COLUMNS =
  'id, couple_id, display_name, birthday, agreement, timezone, push_token, notif_prefs, quiet_start, quiet_end, work_mode, lock_screen_private';

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const userId = session?.user.id ?? null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setAuthReady(true);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, s) => {
      setSession(s);
      if (!s) qc.clear(); // aucune donnée ne survit à une déconnexion
    });
    return () => sub.subscription.unsubscribe();
  }, [qc]);

  const bubble = useQuery({
    queryKey: ['bubble', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data: profiles, error } = await supabase.from('profiles').select(PROFILE_COLUMNS);
      if (error) throw error;
      const me = (profiles as Profile[]).find((p) => p.id === userId) ?? null;
      const partner = (profiles as Profile[]).find((p) => p.id !== userId) ?? null;
      let couple: Couple | null = null;
      if (me?.couple_id) {
        const { data, error: e2 } = await supabase
          .from('couples')
          .select('id, created_at, created_by, started_on, surprise_mode, invite_expires_at')
          .eq('id', me.couple_id)
          .single();
        if (e2) throw e2;
        couple = data as Couple;
      }
      return { me, partner, couple };
    },
  });

  // L'arrivée du partenaire (ou un changement de réglage) met à jour la bulle en direct.
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`bubble:${userId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'profiles' }, () =>
        qc.invalidateQueries({ queryKey: ['bubble', userId] }),
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'couples' }, () =>
        qc.invalidateQueries({ queryKey: ['bubble', userId] }),
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, qc]);

  const value = useMemo<SessionContextValue>(() => {
    const me = bubble.data?.me ?? null;
    const partner = bubble.data?.partner ?? null;
    const couple = bubble.data?.couple ?? null;
    let status: SessionStatus;
    if (!authReady) status = 'loading';
    else if (!session) status = 'signed_out';
    else if (bubble.isPending) status = 'loading';
    else if (!me) status = 'needs_profile';
    else if (!couple) status = 'needs_couple';
    else if (!partner) status = 'waiting_partner';
    else status = 'ready';

    return {
      status: session && bubble.isError && !bubble.data ? 'error' : status,
      session,
      userId,
      me,
      partner,
      couple,
      error: bubble.error,
      refresh: async () => {
        await qc.invalidateQueries({ queryKey: ['bubble', userId] });
      },
      signOut: async () => {
        await supabase.auth.signOut();
      },
    };
  }, [authReady, session, userId, bubble.data, bubble.isPending, bubble.isError, bubble.error, qc]);

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error('useSession doit être utilisé dans <SessionProvider>');
  return ctx;
}

/** Pour les écrans de l'espace « ready » : garantit la présence des deux profils et du couple. */
export function useBubble() {
  const { me, partner, couple, userId } = useSession();
  if (!me || !partner || !couple || !userId) throw new Error('Bulle incomplète');
  return { me, partner, couple, userId };
}
