import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { todayKey } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import type { Mood, MoodKey } from '@/lib/types';

/** Humeurs du jour (la mienne + celle de l'autre si partagée — la RLS s'en charge). */
export function useTodayMoods() {
  const day = todayKey();
  return useQuery({
    queryKey: ['moods', day],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('moods')
        .select('id, user_id, day, mood, note, shared, updated_at')
        .eq('day', day);
      if (error) throw error;
      return data as Mood[];
    },
  });
}

export function useSetMood(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { mood: MoodKey; shared: boolean; note?: string | null }) => {
      const { error } = await supabase
        .from('moods')
        .upsert({ user_id: userId, day: todayKey(), ...input }, { onConflict: 'user_id,day' });
      if (error) throw error;
    },
    onMutate: () => haptic.light(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['moods'] }),
  });
}

export function useClearMood(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('moods').delete().eq('user_id', userId).eq('day', todayKey());
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['moods'] }),
  });
}
