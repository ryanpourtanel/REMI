import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { supabase } from '@/lib/supabase';

/** Table Postgres → clés de cache à rafraîchir. La RLS filtre ce que chaque personne reçoit. */
const TABLE_KEYS: Record<string, string[][]> = {
  attentions: [['attentions']],
  custom_attentions: [['custom-attentions']],
  moods: [['moods']],
  daily_photos: [['photos']],
  photo_comments: [['photo-comments']],
  events: [['events']],
  reveal_answers: [['answers']],
  notifications: [['notifications']],
};

export function RealtimeSync({ coupleId }: { coupleId: string }) {
  const qc = useQueryClient();

  useEffect(() => {
    let channel = supabase.channel(`couple:${coupleId}`);
    for (const table of Object.keys(TABLE_KEYS)) {
      const filter = table === 'notifications' ? undefined : `couple_id=eq.${coupleId}`;
      channel = channel.on('postgres_changes', { event: '*', schema: 'public', table, filter }, () => {
        for (const key of TABLE_KEYS[table]) qc.invalidateQueries({ queryKey: key });
      });
    }
    channel.subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [coupleId, qc]);

  return null;
}
