import { useMemo, useState, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';

import { toRevealState, useGameAnswers, usePendingForMe, useReveal, useSubmitAnswer } from '@/hooks/use-answers';
import { humanizeError } from '@/lib/errors';
import type { GameKey } from '@/lib/types';
import { useBubble } from '@/providers/session';
import { spacing, useTheme } from '@/theme';

import { RevealPanel } from './reveal';
import { Screen } from './screen';
import { Button, Card, ErrorState, Pressy, SkeletonCard, Text } from './ui';

export interface ChoicePrompt {
  id: string;
  text: string;
  options: { value: string; label: string }[];
  badge?: string;
}

/**
 * Moteur commun « Qui de nous deux ? » / « Tu préfères ? » :
 * chacun choisit en secret, la révélation est simultanée (garantie par la RLS).
 */
export function ChoiceGame({
  game,
  prompts,
  intro,
  header,
}: {
  game: GameKey;
  prompts: ChoicePrompt[];
  intro: string;
  header?: ReactNode;
}) {
  const { c } = useTheme();
  const { partner, userId } = useBubble();
  const all = useGameAnswers(game);
  const pending = usePendingForMe(game);
  const [currentId, setCurrentId] = useState<string | null>(null);

  const answeredByMe = useMemo(
    () => new Set((all.data ?? []).filter((a) => a.user_id === userId).map((a) => a.prompt_key)),
    [all.data, userId],
  );

  // Priorité : les questions où l'autre attend ma réponse, puis la suite dans l'ordre.
  const next = useMemo(() => {
    const waiting = prompts.find((p) => pending.data?.includes(p.id) && !answeredByMe.has(p.id));
    return waiting ?? prompts.find((p) => !answeredByMe.has(p.id)) ?? null;
  }, [prompts, pending.data, answeredByMe]);

  const current = prompts.find((p) => p.id === currentId) ?? next;

  const stats = useMemo(() => {
    const byKey = new Map<string, ReturnType<typeof toRevealState>>();
    const keys = new Set((all.data ?? []).map((a) => a.prompt_key));
    for (const k of keys)
      byKey.set(
        k,
        toRevealState(
          (all.data ?? []).filter((a) => a.prompt_key === k),
          userId,
        ),
      );
    const revealed = [...byKey.values()].filter((s) => s.revealed);
    return { revealed: revealed.length, same: revealed.filter((s) => s.mine!.answer === s.theirs!.answer).length };
  }, [all.data, userId]);

  if (all.isPending || pending.isPending)
    return (
      <Screen modal contentStyle={{ paddingTop: 110 }}>
        <SkeletonCard />
      </Screen>
    );
  if (all.isError) {
    return (
      <Screen modal contentStyle={{ paddingTop: 110 }}>
        <ErrorState message={humanizeError(all.error)} onRetry={() => all.refetch()} />
      </Screen>
    );
  }

  return (
    <Screen modal contentStyle={{ paddingTop: 110 }} onRefresh={() => all.refetch()}>
      <Text tone="secondary">{intro}</Text>
      {header}
      {stats.revealed > 0 ? (
        <Text variant="footnote" tone="accent">
          {stats.same} réponse{stats.same > 1 ? 's' : ''} identique{stats.same > 1 ? 's' : ''} sur {stats.revealed} révélée
          {stats.revealed > 1 ? 's' : ''} — juste pour en rire et en parler.
        </Text>
      ) : null}

      {current ? (
        <Animated.View key={current.id} entering={FadeInRight.springify()} style={{ gap: spacing.lg }}>
          <Round
            prompt={current}
            game={game}
            partnerName={partner.display_name}
            userId={userId}
            waiting={Boolean(pending.data?.includes(current.id))}
          />
          <Button
            title="Question suivante"
            variant="ghost"
            size="md"
            onPress={() => {
              const idx = prompts.findIndex((p) => p.id === current.id);
              const after = [...prompts.slice(idx + 1), ...prompts.slice(0, idx)].find(
                (p) => !answeredByMe.has(p.id) && p.id !== current.id,
              );
              setCurrentId(after?.id ?? null);
            }}
          />
        </Animated.View>
      ) : (
        <Card tone="soft" style={{ alignItems: 'center', gap: spacing.sm }}>
          <Text variant="title">Bravo 🎉</Text>
          <Text center tone="secondary" style={{ color: c.textSecondary }}>
            Vous avez répondu à toutes les questions. De nouvelles arriveront avec les mises à jour.
          </Text>
        </Card>
      )}
    </Screen>
  );
}

function Round({
  prompt,
  game,
  partnerName,
  userId,
  waiting,
}: {
  prompt: ChoicePrompt;
  game: GameKey;
  partnerName: string;
  userId: string;
  waiting: boolean;
}) {
  const { c } = useTheme();
  const state = useReveal(game, prompt.id, userId);
  const submit = useSubmitAnswer(game, prompt.id);
  const labelOf = (v: string) => prompt.options.find((o) => o.value === v)?.label ?? v;

  return (
    <View style={{ gap: spacing.lg }}>
      <Card style={{ gap: spacing.sm }}>
        {waiting ? (
          <Text variant="caption" tone="accent" style={{ textTransform: 'uppercase' }}>
            {partnerName} a déjà répondu
          </Text>
        ) : prompt.badge ? (
          <Text variant="caption" tone="secondary" style={{ textTransform: 'uppercase' }}>
            {prompt.badge}
          </Text>
        ) : null}
        <Text variant="title">{prompt.text}</Text>
      </Card>

      {state.data?.mine ? (
        <RevealPanel state={state.data} myName="Moi" partnerName={partnerName} format={labelOf} />
      ) : (
        <View style={{ gap: spacing.md }}>
          {prompt.options.map((o) => (
            <Pressy
              key={o.value}
              haptics="medium"
              disabled={submit.isPending}
              onPress={() => submit.mutate({ answer: o.value })}
              style={{
                padding: spacing.xl,
                borderRadius: 22,
                backgroundColor: c.card,
                borderWidth: 1.5,
                borderColor: c.accent,
                alignItems: 'center',
              }}>
              <Text variant="headline" center>
                {o.label}
              </Text>
            </Pressy>
          ))}
          <Button title="Passer" variant="ghost" size="md" onPress={() => submit.mutate({ answer: null, skipped: true })} />
          {submit.isError ? <Text tone="danger">{humanizeError(submit.error)}</Text> : null}
        </View>
      )}
    </View>
  );
}
