import type { Agreement, AttentionCategory } from '@/lib/types';

/** Texte accordé selon le choix de la personne (jamais déduit de son prénom). */
export type Agreed = string | { m: string; f: string; n: string };

/**
 * Accorde un texte en écriture inclusive (« frustré·e », « heureux·se », « inquiet·ète »)
 * selon le choix de la personne : 'm', 'f' ou 'n' (laissé inclusif).
 */
export function accord(label: string, a: Agreement): string {
  if (a === 'n' || !label.includes('·')) return label;
  return label.replace(/(\p{L}+)·(\p{L}+)/gu, (_, base: string, suffix: string) => {
    if (a === 'm') return base;
    if (suffix === 'se' && base.endsWith('x')) return `${base.slice(0, -1)}se`;
    if (suffix === 'ète' && base.endsWith('et')) return `${base.slice(0, -2)}ète`;
    if (suffix === 'ère' && base.endsWith('er')) return `${base.slice(0, -2)}ère`;
    if (suffix === 've' && base.endsWith('f')) return `${base.slice(0, -1)}ve`;
    return `${base}${suffix}`;
  });
}

export const agree = (t: Agreed, a: Agreement) => (typeof t === 'string' ? accord(t, a) : t[a]);

export interface AttentionPreset {
  kind: string;
  emoji: string;
  label: Agreed; // ce que voit l'expéditeur sur le bouton
  notif: Agreed; // « Marie <notif> » dans la notification
  sensitive?: boolean;
  /** Animation affichée à l'ouverture chez le partenaire */
  effect: 'hearts' | 'hug' | 'kiss' | 'sparkle' | 'moon' | 'sun';
}

export const ATTENTIONS: AttentionPreset[] = [
  { kind: 'think', emoji: '❤️', label: 'Je pense à toi', notif: 'pense à toi', effect: 'hearts' },
  { kind: 'love', emoji: '🥰', label: "Je t'aime", notif: "t'aime", effect: 'hearts' },
  { kind: 'hug', emoji: '🫂', label: "J'ai besoin d'un câlin", notif: "t'envoie un câlin", effect: 'hug' },
  { kind: 'kiss', emoji: '💋', label: "Je t'envoie un bisou", notif: "t'envoie un bisou", effect: 'kiss' },
  { kind: 'miss', emoji: '🥺', label: 'Tu me manques', notif: 'pense fort à toi, tu lui manques', effect: 'hearts' },
  {
    kind: 'moment',
    emoji: '☕',
    label: 'On se fait un moment à deux ?',
    notif: 'te propose un moment à deux',
    effect: 'sparkle',
  },
  { kind: 'desire', emoji: '😏', label: "J'ai envie de toi", notif: 'a envie de toi', effect: 'kiss', sensitive: true },
  {
    kind: 'courage',
    emoji: '💪',
    label: 'Bon courage pour ta journée',
    notif: "t'envoie du courage pour ta journée",
    effect: 'sun',
  },
  {
    kind: 'proud',
    emoji: '🫶',
    label: { m: 'Je suis fier de toi', f: 'Je suis fière de toi', n: 'Je suis fier·ère de toi' },
    notif: { m: 'est fier de toi', f: 'est fière de toi', n: 'est fier·ère de toi' },
    effect: 'sparkle',
  },
  { kind: 'night', emoji: '🌙', label: 'Bonne nuit mon amour', notif: 'te souhaite une bonne nuit', effect: 'moon' },
  { kind: 'home', emoji: '🏠', label: "J'ai hâte de te retrouver", notif: 'a hâte de te retrouver', effect: 'hearts' },
  { kind: 'need', emoji: '❤️‍🩹', label: "J'ai besoin de toi", notif: 'a besoin de toi', effect: 'hug' },
];

export const QUICK_REACTIONS = ['❤️', '🥰', '😘', '🫶', '🥹', '😂'];

export const effectFor = (kind: string): AttentionPreset['effect'] => ATTENTIONS.find((a) => a.kind === kind)?.effect ?? 'hearts';

// --- Espace « On se retrouve » ------------------------------------------------

export interface TalkItem {
  kind: string;
  emoji: string;
  label: Agreed;
  category: AttentionCategory;
}

export const EMOTIONS: TalkItem[] = [
  { kind: 'sadness', emoji: '🌧️', label: 'Je me sens triste', category: 'emotion' },
  { kind: 'anger', emoji: '🌋', label: 'Je ressens de la colère', category: 'emotion' },
  { kind: 'frustration', emoji: '🌀', label: 'Je me sens frustré·e', category: 'emotion' },
  { kind: 'misunderstood', emoji: '🌫️', label: 'Je me sens incompris·e', category: 'emotion' },
  { kind: 'jealousy', emoji: '🌿', label: 'Je ressens de la jalousie', category: 'emotion' },
  { kind: 'fatigue', emoji: '🪫', label: 'Je suis fatigué·e', category: 'emotion' },
  { kind: 'lonely', emoji: '🕯️', label: 'Je me sens seul·e', category: 'emotion' },
  { kind: 'worry', emoji: '🌊', label: 'Je suis inquiet·ète', category: 'emotion' },
  { kind: 'reassure', emoji: '🤍', label: "J'ai besoin d'être rassuré·e", category: 'emotion' },
];

export const NEEDS: TalkItem[] = [
  { kind: 'listen', emoji: '👂', label: "J'ai besoin d'être écouté·e", category: 'need' },
  { kind: 'hug', emoji: '🫂', label: "J'ai besoin d'un câlin", category: 'need' },
  { kind: 'time', emoji: '⏳', label: "J'ai besoin d'un peu de temps", category: 'need' },
  { kind: 'reassure', emoji: '🤍', label: "J'aimerais que tu me rassures", category: 'need' },
  { kind: 'understand', emoji: '🪞', label: "J'ai besoin que tu comprennes mon point de vue", category: 'need' },
  { kind: 'lost', emoji: '🧭', label: 'Je ne sais pas comment expliquer ce que je ressens', category: 'need' },
  { kind: 'no_solution', emoji: '🌙', label: 'Je ne cherche pas une solution, seulement ton écoute', category: 'need' },
  { kind: 'fresh_start', emoji: '🌱', label: "J'aimerais qu'on reparte sur de bonnes bases", category: 'need' },
];

export const RECONCILE: TalkItem[] = [
  { kind: 'ready', emoji: '🕊️', label: 'Je suis prêt·e à parler', category: 'reconcile' },
  { kind: 'sorry', emoji: '🤍', label: 'Je suis désolé·e', category: 'reconcile' },
  { kind: 'love_anyway', emoji: '❤️', label: "Je t'aime, même quand on se dispute", category: 'reconcile' },
  { kind: 'no_grudge', emoji: '🌤️', label: 'Je ne veux pas qu’on reste fâchés', category: 'reconcile' },
  { kind: 'again', emoji: '🔁', label: 'On recommence ?', category: 'reconcile' },
];
