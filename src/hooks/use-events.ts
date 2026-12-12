import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { nextYearly, todayKey } from '@/lib/dates';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import type { CalendarEvent, Couple, EventCategory, Profile } from '@/lib/types';

const COLS = 'id, created_by, title, day, category, description, note, photo_path, is_important, recurs_yearly, created_at';

export function useEventsInRange(from: string, to: string) {
  return useQuery({
    queryKey: ['events', 'range', from, to],
    queryFn: async () => {
      const { data, error } = await supabase.from('events').select(COLS).gte('day', from).lte('day', to).order('day');
      if (error) throw error;
      return data as CalendarEvent[];
    },
  });
}

export function useEvent(id: string | undefined) {
  return useQuery({
    queryKey: ['events', 'one', id],
    enabled: Boolean(id),
    queryFn: async () => {
      const { data, error } = await supabase.from('events').select(COLS).eq('id', id!).single();
      if (error) throw error;
      return data as CalendarEvent;
    },
  });
}

export function useImportantEvents() {
  return useQuery({
    queryKey: ['events', 'important'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('events')
        .select(COLS)
        .or('is_important.eq.true,recurs_yearly.eq.true')
        .neq('category', 'intimate');
      if (error) throw error;
      return data as CalendarEvent[];
    },
  });
}

export interface UpcomingDate {
  key: string;
  day: string;
  title: string;
  emoji: string;
}

/** Dates importantes à venir : anniversaire de couple, anniversaires de naissance, événements marqués. */
export function computeUpcoming(couple: Couple, people: Profile[], events: CalendarEvent[]): UpcomingDate[] {
  const today = todayKey();
  const list: UpcomingDate[] = [];
  if (couple.started_on) {
    const d = nextYearly(couple.started_on);
    const years = Number(d.slice(0, 4)) - Number(couple.started_on.slice(0, 4));
    if (years > 0) list.push({ key: 'anniv', day: d, title: `Nos ${years} an${years > 1 ? 's' : ''}`, emoji: '❤️' });
  }
  for (const p of people) {
    if (p.birthday)
      list.push({ key: `bday-${p.id}`, day: nextYearly(p.birthday), title: `Anniversaire de ${p.display_name}`, emoji: '🎂' });
  }
  for (const e of events) {
    if (e.category === 'intimate') continue;
    const day = e.recurs_yearly ? nextYearly(e.day) : e.day;
    if (day >= today) list.push({ key: e.id, day, title: e.title, emoji: e.recurs_yearly ? '🔁' : '✨' });
  }
  return list.sort((a, b) => a.day.localeCompare(b.day));
}

export interface EventInput {
  title: string;
  day: string;
  category: EventCategory;
  description: string | null;
  note: number | null;
  photo_path: string | null;
  is_important: boolean;
  recurs_yearly: boolean;
}

export function useSaveEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...input }: EventInput & { id?: string }) => {
      const { error } = id
        ? await supabase.from('events').update(input).eq('id', id)
        : await supabase.from('events').insert(input);
      if (error) throw error;
    },
    onSuccess: () => {
      haptic.success();
      qc.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

export function useDeleteEvent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('events').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['events'] }),
  });
}
