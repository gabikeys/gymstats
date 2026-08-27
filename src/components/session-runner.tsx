"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { ExerciseLogger } from "@/components/exercise-logger";
import { RestTimerProvider } from "@/components/rest-timer";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { STATUS_META } from "@/lib/format";
import { cn } from "@/lib/utils";
import { deleteSession, finishSession } from "@/server/actions/sessions";
import type { SessionBoard } from "@/server/queries/sessions";

function firstPendingIndex(board: SessionBoard): number {
  const index = board.exercises.findIndex((item) => !item.logged?.completedAt);
  return index < 0 ? 0 : index;
}

export function SessionRunner({ board }: { board: SessionBoard }) {
  const router = useRouter();
  const [index, setIndex] = useState(() => firstPendingIndex(board));
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const total = board.exercises.length;
  const current = board.exercises[Math.min(index, Math.max(0, total - 1))];
  const done = board.exercises.filter((item) => item.logged?.completedAt).length;

  function finish() {
    setError(null);
    startTransition(async () => {
      const result = await finishSession(board.id);
      if (result.ok) {
        router.push(`/sessao/${board.id}/resumo`);
      } else {
        setError(result.error);
      }
    });
  }

  function discard() {
    startTransition(async () => {
      const result = await deleteSession(board.id);
      if (result.ok) router.push("/");
      else setError(result.error);
    });
  }

  if (total === 0) {
    return (
      <EmptyState
        title="Este treino ainda não tem exercícios"
        description="Adicione exercícios ao treino para poder registrá-lo."
      />
    );
  }

  return (
    <RestTimerProvider>
      <div className="space-y-4">
        <div>
          <div className="mb-2 flex items-center justify-between text-sm">
            <span className="text-muted">
              {done} de {total} exercícios
            </span>
            <span className="tnum text-muted">
              {Math.round((done / total) * 100)}%
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all"
              style={{ width: `${(done / total) * 100}%` }}
            />
          </div>
        </div>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
          {board.exercises.map((item, itemIndex) => {
            const completed = Boolean(item.logged?.completedAt);
            const active = itemIndex === index;
            return (
              <button
                key={item.workoutExerciseId}
                type="button"
                onClick={() => setIndex(itemIndex)}
                className={cn(
                  "flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs",
                  active
                    ? "border-text bg-text text-bg"
                    : completed
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300"
                      : "border-border bg-surface text-muted",
                )}
              >
                {completed ? <span aria-hidden>✓</span> : null}
                <span className="max-w-32 truncate">{item.exercise.name}</span>
              </button>
            );
          })}
        </div>

        <ExerciseLogger
          key={current.workoutExerciseId}
          item={current}
          sessionId={board.id}
          position={index + 1}
          total={total}
          onSaved={() => {
            const next = board.exercises.findIndex(
              (item, itemIndex) =>
                itemIndex !== index && !item.logged?.completedAt,
            );
            if (next >= 0) {
              setIndex(next);
            } else {
              finish();
            }
          }}
        />

        {error ? (
          <p role="alert" className="text-sm text-rose-500">
            {error}
          </p>
        ) : null}

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            onClick={finish}
            disabled={pending || done === 0}
          >
            Finalizar treino
          </Button>
          <Button variant="ghost" onClick={discard} disabled={pending}>
            Descartar
          </Button>
        </div>

        <p className="px-1 text-center text-xs text-muted">
          Legenda: {STATUS_META.INCREASE.emoji} aumentar ·{" "}
          {STATUS_META.MAINTAIN.emoji} manter · {STATUS_META.REVIEW.emoji}{" "}
          reavaliar
        </p>
      </div>
    </RestTimerProvider>
  );
}
