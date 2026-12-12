import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import type { GameKey, RevealAnswer } from '@/lib/types';

const COLS = 'id, user_id, game, prompt_key, answer, skipped, created_at';

export interface RevealState {
  mine: RevealAnswer | null;
  theirs: RevealAnswer | null; // visible uniquement si j'ai répondu (garanti par la RLS)
  revealed: boolean;
}

export function toRevealState(rows: RevealAnswer[], userId: string): RevealState {
  const mine = rows.find((r) => r.user_id === userId) ?? null;
  const theirs = rows.find((r) => r.user_id !== userId) ?? null;
  return { mine, theirs, revealed: Boolean(mine && !mine.skipped && theirs && !theirs.skipped) };
}

export function useReveal(game: GameKey, key: string, userId: string) {
  return useQuery({
    queryKey: ['answers', game, key],
    queryFn: async () => {
      const { data, error } = await supabase.from('reveal_answers').select(COLS).eq('game', game).eq('prompt_key', key);
      if (error) throw error;
      return toRevealState(data as RevealAnswer[], userId);
    },
  });
}

/** Toutes mes réponses + celles de l'autre déjà révélées pour un jeu. */
export function useGameAnswers(game: GameKey) {
  return useQuery({
    queryKey: ['answers', game, 'all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('reveal_answers')
        .select(COLS)
        .eq('game', game)
        .order('created_at', { ascending: false })
        .limit(500);
      if (error) throw error;
      return data as RevealAnswer[];
    },
  });
}

/**
 * Invitations : questions auxquelles l'autre a répondu et pas moi.
 * La RLS masque les réponses de l'autre tant que je n'ai pas répondu ; on passe donc par une
 * fonction qui ne renvoie que les clés, jamais le contenu.
 */
export function usePendingForMe(game: GameKey) {
  return useQuery({
    queryKey: ['answers', game, 'pending'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('partner_answered_keys', { p_game: game });
      if (error) throw error;
      return (data as { prompt_key: string }[]).map((r) => r.prompt_key);
    },
  });
}

export function useSubmitAnswer(game: GameKey, key: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { answer: string | null; skipped?: boolean }) => {
      const { error } = await supabase.from('reveal_answers').insert({
        game,
        prompt_key: key,
        answer: input.skipped ? null : input.answer,
        skipped: input.skipped ?? false,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      haptic.success();
      qc.invalidateQueries({ queryKey: ['answers', game] });
    },
  });
}
