// Types des lignes Supabase (miroir de supabase/migrations). Régénérables avec :
//   npx supabase gen types typescript --project-id <ref> > src/lib/database.types.ts

export type Agreement = 'm' | 'f' | 'n';

export type NotifPrefs = Partial<
  Record<'attention' | 'photo' | 'comment' | 'answer' | 'reveal' | 'event' | 'reminder' | 'talk', boolean>
> & { intimate_on_lockscreen?: boolean };

export interface Profile {
  id: string;
  couple_id: string | null;
  display_name: string;
  birthday: string | null;
  agreement: Agreement;
  timezone: string;
  push_token: string | null;
  notif_prefs: NotifPrefs;
  quiet_start: string | null;
  quiet_end: string | null;
  work_mode: boolean;
  lock_screen_private: boolean;
}

export interface Couple {
  id: string;
  created_at: string;
  created_by: string | null;
  started_on: string | null;
  surprise_mode: boolean;
  invite_expires_at: string | null;
}

export type AttentionCategory = 'attention' | 'reaction' | 'emotion' | 'need' | 'reconcile';

export interface Attention {
  id: string;
  couple_id: string;
  sender_id: string;
  category: AttentionCategory;
  kind: string;
  emoji: string;
  label: string;
  notif_text: string | null;
  sensitive: boolean;
  reply_to: string | null;
  seen_at: string | null;
  created_at: string;
}

export interface CustomAttention {
  id: string;
  created_by: string;
  emoji: string;
  label: string;
  created_at: string;
}

export type MoodKey = 'happy' | 'in_love' | 'tired' | 'stressed' | 'sad' | 'need_attention' | 'need_calm' | 'want_together';

export interface Mood {
  id: string;
  user_id: string;
  day: string;
  mood: MoodKey;
  note: string | null;
  shared: boolean;
  updated_at: string;
}

export interface DailyPhoto {
  id: string;
  user_id: string;
  day: string;
  storage_path: string;
  caption: string | null;
  challenge: string | null;
  width: number | null;
  height: number | null;
  created_at: string;
}

export interface PhotoComment {
  id: string;
  photo_id: string;
  user_id: string;
  emoji: string | null;
  body: string | null;
  created_at: string;
}

export type EventCategory =
  'romantic' | 'photo' | 'intimate' | 'travel' | 'date' | 'birthday' | 'surprise' | 'project' | 'milestone';

export interface CalendarEvent {
  id: string;
  created_by: string | null;
  title: string;
  day: string;
  category: EventCategory;
  description: string | null;
  note: number | null;
  photo_path: string | null;
  is_important: boolean;
  recurs_yearly: boolean;
  created_at: string;
}

export type GameKey = 'daily' | 'who' | 'wyr';

export interface RevealAnswer {
  id: string;
  user_id: string;
  game: GameKey;
  prompt_key: string;
  answer: string | null;
  skipped: boolean;
  created_at: string;
}

export interface AppNotification {
  id: string;
  type: string;
  body: string;
  data: Record<string, unknown>;
  read_at: string | null;
  created_at: string;
}
