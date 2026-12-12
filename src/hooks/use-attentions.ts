import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import type { Attention, AttentionCategory, CustomAttention } from '@/lib/types';

const COLS = 'id, couple_id, sender_id, category, kind, emoji, label, notif_text, sensitive, reply_to, seen_at, created_at';

export function useRecentAttentions(limit = 30) {
  return useQuery({
    queryKey: ['attentions', 'recent', limit],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('attentions')
        .select(COLS)
        .order('created_at', { ascending: false })
        .limit(limit);
      if (error) throw error;
      return data as Attention[];
    },
  });
}

/** Attentions reçues et pas encore vues : déclenchent l'animation à l'ouverture. */
export function useUnseenAttentions(userId: string) {
  return useQuery({
    queryKey: ['attentions', 'unseen', userId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('attentions')
        .select(COLS)
        .neq('sender_id', userId)
        .is('seen_at', null)
        .order('created_at', { ascending: true })
        .limit(10);
      if (error) throw error;
      return data as Attention[];
    },
  });
}

export function useMarkSeen() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (ids: string[]) => {
      if (ids.length === 0) return;
      const { error } = await supabase.from('attentions').update({ seen_at: new Date().toISOString() }).in('id', ids);
      if (error) throw error;
    },
    // La fenêtre se ferme tout de suite, sans attendre la réponse du serveur.
    onMutate: (ids: string[]) => {
      qc.setQueriesData<Attention[]>({ queryKey: ['attentions', 'unseen'] }, (old) => old?.filter((a) => !ids.includes(a.id)));
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ['attentions'] }),
  });
}

export interface SendAttentionInput {
  category?: AttentionCategory;
  kind: string;
  emoji: string;
  label: string;
  notif_text?: string | null;
  sensitive?: boolean;
  reply_to?: string | null;
}

export function useSendAttention() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: SendAttentionInput) => {
      const { error } = await supabase.from('attentions').insert({
        category: input.category ?? 'attention',
        kind: input.kind,
        emoji: input.emoji,
        label: input.label,
        notif_text: input.notif_text ?? null,
        sensitive: input.sensitive ?? false,
        reply_to: input.reply_to ?? null,
      });
      if (error) throw error;
    },
    onMutate: () => {
      haptic.heartbeat();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['attentions'] }),
    onError: () => haptic.warning(),
  });
}

export function useCustomAttentions() {
  return useQuery({
    queryKey: ['custom-attentions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('custom_attentions')
        .select('id, created_by, emoji, label, created_at')
        .order('created_at');
      if (error) throw error;
      return data as CustomAttention[];
    },
  });
}

export function useCreateCustomAttention() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { emoji: string; label: string }) => {
      const { error } = await supabase.from('custom_attentions').insert(input);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['custom-attentions'] }),
  });
}

export function useDeleteCustomAttention() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('custom_attentions').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['custom-attentions'] }),
  });
}
