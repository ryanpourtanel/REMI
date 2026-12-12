import { useState } from 'react';

import { RevealPanel } from '@/components/reveal';
import { Screen } from '@/components/screen';
import { Button, Card, ErrorState, Field, SkeletonCard, Text } from '@/components/ui';
import { accord } from '@/content/attentions';
import { questionOfDay } from '@/content/daily';
import { CATEGORY_LABELS } from '@/content/questions';
import { useReveal, useSubmitAnswer } from '@/hooks/use-answers';
import { formatLong, todayKey } from '@/lib/dates';
import { humanizeError } from '@/lib/errors';
import { useBubble } from '@/providers/session';
import { spacing } from '@/theme';

/** Question du jour : réponses secrètes, révélées seulement quand les deux ont répondu. */
export default function DailyQuestion() {
  const { me, partner, userId } = useBubble();
  const day = todayKey();
  const q = questionOfDay(day);
  const state = useReveal('daily', day, userId);
  const submit = useSubmitAnswer('daily', day);
  const [answer, setAnswer] = useState('');

  return (
    <Screen
      modal
      eyebrow={formatLong(day)}
      title="Question du jour"
      contentStyle={{ paddingTop: 110 }}
      onRefresh={() => state.refetch()}>
      <Card style={{ gap: spacing.sm }}>
        <Text variant="caption" tone="accent" style={{ textTransform: 'uppercase' }}>
          {CATEGORY_LABELS[q.category]}
        </Text>
        <Text variant="title">{accord(q.text, me.agreement)}</Text>
      </Card>

      {state.isPending ? (
        <SkeletonCard />
      ) : state.isError ? (
        <ErrorState message={humanizeError(state.error)} onRetry={() => state.refetch()} />
      ) : state.data.mine ? (
        <RevealPanel state={state.data} myName="Moi" partnerName={partner.display_name} />
      ) : (
        <>
          <Field
            value={answer}
            onChangeText={setAnswer}
            placeholder="Ta réponse, en toute sincérité…"
            multiline
            maxLength={2000}
          />
          <Text variant="footnote" tone="tertiary">
            {partner.display_name} ne verra ta réponse qu’après avoir répondu à son tour. Une réponse donnée ne peut plus être
            modifiée.
          </Text>
          <Button
            title="Envoyer en secret"
            icon="🔒"
            onPress={() => submit.mutate({ answer: answer.trim() })}
            loading={submit.isPending}
            disabled={!answer.trim()}
          />
          <Button
            title="Passer cette question"
            variant="ghost"
            size="md"
            onPress={() => submit.mutate({ answer: null, skipped: true })}
          />
          {submit.isError ? <Text tone="danger">{humanizeError(submit.error)}</Text> : null}
        </>
      )}
    </Screen>
  );
}
