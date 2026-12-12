/** Transforme une erreur technique en message doux et compréhensible. */
export function humanizeError(error: unknown): string {
  const raw =
    typeof error === 'string'
      ? error
      : error && typeof error === 'object' && 'message' in error
        ? String((error as { message: unknown }).message)
        : '';

  if (!raw) return 'Un petit souci est survenu. Réessaie dans un instant.';
  if (/network|fetch|Failed to fetch|timeout/i.test(raw)) return 'Connexion impossible. Vérifie ton réseau puis réessaie.';
  if (/Token has expired|otp.*(expired|invalid)|invalid.*otp/i.test(raw)) return 'Ce code a expiré ou est incorrect.';
  if (/rate limit|security purposes/i.test(raw)) return 'Trop de tentatives. Patiente une minute avant de réessayer.';
  if (/duplicate key.*daily_photos/i.test(raw)) return 'Tu as déjà partagé ta photo du jour.';
  if (/duplicate key.*reveal_answers/i.test(raw)) return 'Tu as déjà répondu à cette question.';
  if (/row-level security|permission denied/i.test(raw)) return "Cette action n'est pas autorisée.";
  if (/JWT|not authenticated|Non authentifié/i.test(raw)) return 'Ta session a expiré. Reconnecte-toi.';
  // Messages déjà rédigés en français côté base (exceptions plpgsql)
  if (/[éèàçù]|Code invalide|couple/i.test(raw)) return raw;
  return 'Un petit souci est survenu. Réessaie dans un instant.';
}
