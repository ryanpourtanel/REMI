import type { EventCategory, MoodKey } from '@/lib/types';

export const MOODS: { key: MoodKey; emoji: string; label: string }[] = [
  { key: 'happy', emoji: '😊', label: 'Heureux·se' },
  { key: 'in_love', emoji: '🥰', label: 'Amoureux·se' },
  { key: 'tired', emoji: '😴', label: 'Fatigué·e' },
  { key: 'stressed', emoji: '😮‍💨', label: 'Stressé·e' },
  { key: 'sad', emoji: '😔', label: 'Triste' },
  { key: 'need_attention', emoji: '🤲', label: "Besoin d'attention" },
  { key: 'need_calm', emoji: '🍃', label: 'Besoin de calme' },
  { key: 'want_together', emoji: '👫', label: 'Envie d’être ensemble' },
];

export const moodByKey = (k: MoodKey) => MOODS.find((m) => m.key === k)!;

export const EVENT_CATEGORIES: { key: EventCategory; emoji: string; label: string }[] = [
  { key: 'romantic', emoji: '❤️', label: 'Moment romantique' },
  { key: 'photo', emoji: '📸', label: 'Photo du jour' },
  { key: 'intimate', emoji: '🔥', label: 'Moment intime' },
  { key: 'travel', emoji: '✈️', label: 'Voyage' },
  { key: 'date', emoji: '🍷', label: 'Rendez-vous amoureux' },
  { key: 'birthday', emoji: '🎂', label: 'Anniversaire' },
  { key: 'surprise', emoji: '🎁', label: 'Surprise' },
  { key: 'project', emoji: '🏠', label: 'Projet commun' },
  { key: 'milestone', emoji: '⭐', label: 'Souvenir marquant' },
];

export const categoryByKey = (k: EventCategory) => EVENT_CATEGORIES.find((c) => c.key === k)!;

export const PHOTO_CHALLENGES = [
  'Ce qui m’a fait sourire aujourd’hui',
  'Ce que j’aurais aimé partager avec toi',
  'Mon petit bonheur du jour',
  'Une photo qui me fait penser à toi',
  'Mon humeur en une image',
  'Une photo de nous que j’adore',
  'Un endroit où j’aimerais t’emmener',
  'Le détail que personne d’autre n’aurait remarqué',
  'La vue depuis là où je suis',
  'Ce que je suis en train de savourer',
  'Une couleur qui m’a arrêté·e aujourd’hui',
  'Ce qui m’attend ce soir',
];

export const ROULETTE = [
  { emoji: '💆', label: 'Massage' },
  { emoji: '🍽️', label: 'Dîner surprise' },
  { emoji: '📵', label: 'Soirée sans téléphone' },
  { emoji: '🥐', label: 'Petit-déjeuner au lit' },
  { emoji: '🎁', label: 'Activité surprise' },
  { emoji: '🌌', label: 'Balade nocturne' },
  { emoji: '🗺️', label: 'Choisir un voyage ensemble' },
  { emoji: '💌', label: 'Recréer notre premier rendez-vous' },
];
