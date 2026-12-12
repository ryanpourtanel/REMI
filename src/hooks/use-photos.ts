import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { todayKey } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { removeImage, uploadImage, type PickedImage } from '@/lib/media';
import { supabase } from '@/lib/supabase';
import type { DailyPhoto, PhotoComment } from '@/lib/types';

const COLS = 'id, user_id, day, storage_path, caption, challenge, width, height, created_at';

export function usePhotosForDay(day = todayKey()) {
  return useQuery({
    queryKey: ['photos', 'day', day],
    queryFn: async () => {
      const { data, error } = await supabase.from('daily_photos').select(COLS).eq('day', day);
      if (error) throw error;
      return data as DailyPhoto[];
    },
  });
}

export function usePhotosInRange(from: string, to: string) {
  return useQuery({
    queryKey: ['photos', 'range', from, to],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('daily_photos')
        .select(COLS)
        .gte('day', from)
        .lte('day', to)
        .order('day', { ascending: false });
      if (error) throw error;
      return data as DailyPhoto[];
    },
  });
}

/** « Il y a un an » : photos prises le même jour les années précédentes. */
export function usePhotosOnThisDay(day = todayKey()) {
  const monthDay = day.slice(5);
  return useQuery({
    queryKey: ['photos', 'on-this-day', day],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('daily_photos')
        .select(COLS)
        .lt('day', day)
        .eq('month_day', monthDay)
        .order('day', { ascending: false });
      if (error) throw error;
      return data as DailyPhoto[];
    },
  });
}

export function usePhoto(id: string) {
  return useQuery({
    queryKey: ['photos', 'one', id],
    queryFn: async () => {
      const { data, error } = await supabase.from('daily_photos').select(COLS).eq('id', id).single();
      if (error) throw error;
      return data as DailyPhoto;
    },
  });
}

export function usePublishPhoto(coupleId: string, userId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { image: PickedImage; caption: string; challenge: string | null }) => {
      const up = await uploadImage('daily-photos', coupleId, userId, input.image);
      const { error } = await supabase.from('daily_photos').insert({
        day: todayKey(),
        storage_path: up.path,
        caption: input.caption.trim() || null,
        challenge: input.challenge,
        width: up.width,
        height: up.height,
      });
      if (error) {
        await removeImage('daily-photos', up.path); // pas de fichier orphelin
        throw error;
      }
    },
    onSuccess: () => {
      haptic.success();
      qc.invalidateQueries({ queryKey: ['photos'] });
    },
  });
}

export function useDeletePhoto() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (photo: DailyPhoto) => {
      const { error } = await supabase.from('daily_photos').delete().eq('id', photo.id);
      if (error) throw error;
      await removeImage('daily-photos', photo.storage_path);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['photos'] }),
  });
}

export function usePhotoComments(photoId: string) {
  return useQuery({
    queryKey: ['photo-comments', photoId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('photo_comments')
        .select('id, photo_id, user_id, emoji, body, created_at')
        .eq('photo_id', photoId)
        .order('created_at');
      if (error) throw error;
      return data as PhotoComment[];
    },
  });
}

export function useAddComment(photoId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { emoji?: string; body?: string }) => {
      const { error } = await supabase
        .from('photo_comments')
        .insert({ photo_id: photoId, emoji: input.emoji ?? null, body: input.body?.trim() || null });
      if (error) throw error;
    },
    onMutate: () => haptic.light(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['photo-comments', photoId] }),
  });
}
