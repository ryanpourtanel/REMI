import { dayOfYear, daysBetween } from '@/lib/dates';

import { PHRASES } from './phrases';
import { DAILY_QUESTIONS } from './questions';

/** Phrase du jour : identique pour les deux, sans répétition sur une année. */
export function phraseOfDay(day: string): string {
  return PHRASES[dayOfYear(day) % PHRASES.length];
}

/** Question du jour : la clé de jeu est la date, l'index tourne en continu. */
export function questionOfDay(day: string) {
  const n = daysBetween('2026-01-01', day);
  const idx = ((n % DAILY_QUESTIONS.length) + DAILY_QUESTIONS.length) % DAILY_QUESTIONS.length;
  return DAILY_QUESTIONS[idx];
}
