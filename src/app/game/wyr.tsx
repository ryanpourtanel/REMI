import { useMemo, useState } from 'react';
import { ScrollView } from 'react-native';

import { ChoiceGame } from '@/components/choice-game';
import { Chip } from '@/components/ui';
import { accord } from '@/content/attentions';
import { WYR_QUESTIONS, type WyrTone } from '@/content/questions';
import { useBubble } from '@/providers/session';
import { spacing } from '@/theme';

const TONES: { key: WyrTone | 'all'; label: string }[] = [
  { key: 'all', label: 'Tout' },
  { key: 'drole', label: 'Drôle' },
  { key: 'romantique', label: 'Romantique' },
  { key: 'insolite', label: 'Insolite' },
  { key: 'intime', label: 'Intime' },
];

export default function WouldYouRather() {
  const { me } = useBubble();
  const [tone, setTone] = useState<WyrTone | 'all'>('all');
  const prompts = useMemo(
    () =>
      WYR_QUESTIONS.filter((q) => tone === 'all' || q.tone === tone).map((q) => ({
        id: q.id,
        text: 'Tu préfères…',
        badge: TONES.find((t) => t.key === q.tone)?.label,
        options: [
          { value: 'a', label: accord(q.a, me.agreement) },
          { value: 'b', label: accord(q.b, me.agreement) },
        ],
      })),
    [tone, me.agreement],
  );
  return (
    <ChoiceGame
      key={tone}
      game="wyr"
      prompts={prompts}
      intro="Dilemmes drôles, romantiques, insolites ou intimes. Chacun choisit, puis on compare."
      header={
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {TONES.map((t) => (
            <Chip key={t.key} label={t.label} selected={tone === t.key} onPress={() => setTone(t.key)} />
          ))}
        </ScrollView>
      }
    />
  );
}
