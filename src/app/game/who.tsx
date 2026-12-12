import { useMemo } from 'react';

import { ChoiceGame } from '@/components/choice-game';
import { WHO_QUESTIONS } from '@/content/questions';
import { useBubble } from '@/providers/session';

export default function WhoGame() {
  const { me, partner } = useBubble();
  // La réponse stockée est l'identifiant de la personne choisie : comparable des deux côtés.
  const prompts = useMemo(
    () =>
      WHO_QUESTIONS.map((q) => ({
        id: q.id,
        text: q.text,
        options: [
          { value: me.id, label: me.display_name },
          { value: partner.id, label: partner.display_name },
        ],
      })),
    [me, partner],
  );
  return <ChoiceGame game="who" prompts={prompts} intro="Choisis en secret. Vos réponses se révèlent en même temps." />;
}
