import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Platform } from 'react-native';

import { getPushState, registerForPush } from '@/lib/push';
import { supabase } from '@/lib/supabase';

/** Ce téléphone / navigateur reçoit-il les notifications ? (le jeton lui-même n'est jamais lu) */
export function usePushStatus() {
  return useQuery({
    queryKey: ['push-status'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('my_push_status');
      if (error) throw error;
      const row = (data as { native: boolean; web: boolean }[])[0];
      const state = getPushState();
      const active = Platform.OS === 'web' ? Boolean(row?.web) && state === 'granted' : Boolean(row?.native);
      return { active, state };
    },
  });
}

export function useEnablePush(userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => registerForPush(userId, true),
    onSettled: () => qc.invalidateQueries({ queryKey: ['push-status'] }),
  });
}
