"use client";

import Link from "next/link";
import { useState, useTransition } from "react";

import { RestTimerButtons, useRestTimer } from "@/components/rest-timer";
import { StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { NumberStepper } from "@/components/ui/number-stepper";
import type { ProgressionResult } from "@/domain/progression";
import { formatLoad, formatRange, formatReps, loadUnit } from "@/lib/format";
import { cn } from "@/lib/utils";
import { saveExerciseSession } from "@/server/actions/sessions";
import type { SessionExerciseView } from "@/server/queries/sessions";

interface SetDraft {
  load: number | null;
  reps: number | null;
  rir: number | null;
}

const RIR_OPTIONS = [0, 1, 2, 3];

function initialSets(item: SessionExerciseView): SetDraft[] {
  const logged = item.logged?.workingSets ?? [];
  if (logged.length > 0) {
    return logged.map((set) => ({
      load: set.load,
      reps: set.reps,
      rir: set.rir,
    }));
  }
  const load = item.suggestedLoad ?? item.config.currentLoad ?? null;
  return Array.from({ length: item.config.sets }, () => ({
    load,
    reps: null,
    rir: null,
  }));
}

export function ExerciseLogger({
  item,
  sessionId,
  position,
  total,
  onSaved,
}: {
  item: SessionExerciseView;
  sessionId: string;
  position: number;
  total: number;
  onSaved: () => void;
}) {
  const { start: startRest } = useRestTimer();
  const [sets, setSets] = useState<SetDraft[]>(() => initialSets(item));
  const [warmups, setWarmups] = useState<{ load: number | null; reps: number | null }[]>(
    () =>
      (item.logged?.warmupSets ?? []).map((set) => ({
        load: set.load,
        reps: set.reps,
      })),
  );
  const [showWarmup, setShowWarmup] = useState(
    (item.logged?.warmupSets.length ?? 0) > 0,
  );
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ProgressionResult | null>(null);
  const [pending, startTransition] = useTransition();

  const { config, exercise, progression, last } = item;
  const unit = loadUnit(exercise.loadType);
  const step = config.increment;
  const targets = progression.repTargets;

  function updateSet(index: number, patch: Partial<SetDraft>) {
    setSets((current) =>
      current.map((set, i) => (i === index ? { ...set, ...patch } : set)),
    );
  }

  function save() {
    setError(null);
    const filled = sets.filter((set) => set.load != null && set.reps != null);
    if (filled.length === 0) {
      setError("Registre ao menos uma série válida com carga e repetições.");
      return;
    }

    // Linha de aquecimento pela metade sumia sem avisar. Agora ela reclama.
    const warmupsToSave = warmups.filter(
      (set) => set.load != null || set.reps != null,
    );
    if (warmupsToSave.some((set) => set.load == null || set.reps == null)) {
      setError(
        "Complete a carga e as repetições do aquecimento, ou remova a linha no ×.",
      );
      return;
    }

    startTransition(async () => {
      const response = await saveExerciseSession({
        workoutSessionId: sessionId,
        workoutExerciseId: item.workoutExerciseId,
        workingSets: filled.map((set) => ({
          load: set.load as number,
          reps: set.reps as number,
          rir: set.rir,
        })),
        warmupSets: warmupsToSave.map((set) => ({
          load: set.load as number,
          reps: set.reps as number,
        })),
      });

      if (!response.ok) {
        setError(response.error);
        return;
      }
      setResult(response.data.progression);
      startRest(config.restSeconds);
    });
  }

  if (result) {
    return (
      <Card className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted">
              Exercício salvo
            </p>
            <h2 className="text-lg font-semibold">{exercise.name}</h2>
          </div>
          <StatusBadge status={result.status} />
        </div>

        <div className="rounded-xl bg-surface-2 p-3">
          <p className="font-medium">{result.title}</p>
          <p className="mt-1 text-sm text-muted">{result.message}</p>
          {result.loadChanged && result.recommendedLoad != null ? (
            <p className="mt-2 text-sm">
              Próxima carga:{" "}
              <span className="font-semibold">
                {formatLoad(result.recommendedLoad, exercise.loadType)}
              </span>
            </p>
          ) : null}
          {result.repTargets.length > 0 ? (
            <p className="mt-1 text-sm text-muted">
              Meta da próxima sessão: {formatReps(result.repTargets)}
            </p>
          ) : null}
        </div>

        {warmups.length > 0 ? (
          <p className="tnum text-xs text-muted">
            Aquecimento registrado:{" "}
            {warmups
              .map(
                (set) =>
                  `${formatLoad(set.load, exercise.loadType, { short: true })} × ${set.reps}`,
              )
              .join(" · ")}
          </p>
        ) : null}

        <RestTimerButtons configured={config.restSeconds} />

        <Button size="lg" className="w-full" onClick={onSaved}>
          {position >= total ? "Ver resultados" : "Próximo exercício"}
        </Button>
      </Card>
    );
  }

  return (
    <Card className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs uppercase tracking-widest text-muted">
            Exercício {position} de {total} · {exercise.muscleGroup}
          </p>
          <h2 className="text-xl font-semibold leading-tight">
            {exercise.name}
          </h2>
          <Link
            href={`/exercicios/${item.workoutExerciseId}`}
            className="text-xs text-accent"
          >
            histórico e configuração
          </Link>
        </div>
        <StatusBadge status={progression.status} />
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="rounded-xl bg-surface-2 p-3">
          <p className="text-xs uppercase tracking-wide text-muted">Último</p>
          <p className="tnum mt-0.5 font-medium">
            {last ? formatLoad(last.load, exercise.loadType) : "—"}
          </p>
          <p className="tnum text-xs text-muted">
            {last ? formatReps(last.reps) : "sem registro"}
          </p>
        </div>
        <div className="rounded-xl bg-surface-2 p-3">
          <p className="text-xs uppercase tracking-wide text-muted">Hoje</p>
          <p className="tnum mt-0.5 font-medium">
            {formatLoad(item.suggestedLoad, exercise.loadType)}
          </p>
          <p className="tnum text-xs text-muted">
            meta {formatRange(config.minReps, config.maxReps)} reps
          </p>
        </div>
      </div>

      <p className="text-sm text-muted">{progression.message}</p>

      <div>
        <button
          type="button"
          onClick={() => {
            setShowWarmup((value) => !value);
            if (!showWarmup && warmups.length === 0) {
              setWarmups([{ load: null, reps: null }]);
            }
          }}
          className="text-xs font-medium uppercase tracking-wide text-muted"
        >
          {showWarmup ? "− Aquecimento" : "+ Aquecimento"}
        </button>

        {showWarmup ? (
          <div className="mt-2 space-y-2 rounded-xl border border-dashed border-border p-3">
            <p className="text-xs text-muted">
              Séries de aquecimento não entram no cálculo da progressão.
            </p>

            {warmups.length > 0 ? (
              <div className="grid grid-cols-[1fr_1fr_2.25rem] gap-2 px-1">
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted">
                  Carga ({unit})
                </span>
                <span className="text-[10px] font-medium uppercase tracking-wide text-muted">
                  Repetições
                </span>
                <span />
              </div>
            ) : null}

            {warmups.map((set, index) => (
              <div
                key={index}
                className="grid grid-cols-[1fr_1fr_2.25rem] items-center gap-2"
              >
                <input
                  type="number"
                  inputMode="decimal"
                  step={step}
                  min={0}
                  aria-label={`Carga do aquecimento ${index + 1}`}
                  placeholder="—"
                  value={set.load ?? ""}
                  onChange={(event) =>
                    setWarmups((current) =>
                      current.map((item2, i) =>
                        i === index
                          ? {
                              ...item2,
                              load:
                                event.target.value === ""
                                  ? null
                                  : Number(event.target.value),
                            }
                          : item2,
                      ),
                    )
                  }
                  className="tnum h-11 w-full rounded-xl border border-border bg-surface px-2 text-center"
                />
                <input
                  type="number"
                  inputMode="numeric"
                  aria-label={`Repetições do aquecimento ${index + 1}`}
                  placeholder="—"
                  value={set.reps ?? ""}
                  onChange={(event) =>
                    setWarmups((current) =>
                      current.map((item2, i) =>
                        i === index
                          ? {
                              ...item2,
                              reps:
                                event.target.value === ""
                                  ? null
                                  : Number(event.target.value),
                            }
                          : item2,
                      ),
                    )
                  }
                  className="tnum h-11 w-full rounded-xl border border-border bg-surface px-2 text-center"
                />
                <button
                  type="button"
                  aria-label={`Remover aquecimento ${index + 1}`}
                  onClick={() =>
                    setWarmups((current) =>
                      current.filter((_, i) => i !== index),
                    )
                  }
                  className="h-11 w-9 rounded-xl border border-border text-muted"
                >
                  ×
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() =>
                setWarmups((current) => [...current, { load: null, reps: null }])
              }
              className="text-xs font-medium text-accent"
            >
              + adicionar série de aquecimento
            </button>
          </div>
        ) : null}
      </div>

      <div className="space-y-3">
        {sets.map((set, index) => (
          <div
            key={index}
            className="rounded-xl border border-border bg-surface-2/60 p-3"
          >
            <div className="mb-2 flex items-center justify-between">
              <p className="text-sm font-medium">
                Série {index + 1}
                {targets[index] ? (
                  <span className="ml-2 text-xs font-normal text-muted">
                    meta {targets[index]} reps
                  </span>
                ) : null}
              </p>
              {sets.length > 1 ? (
                <button
                  type="button"
                  onClick={() =>
                    setSets((current) => current.filter((_, i) => i !== index))
                  }
                  className="text-xs text-muted"
                >
                  remover
                </button>
              ) : null}
            </div>

            <div className="grid grid-cols-[1fr_auto] gap-2">
              <NumberStepper
                label={`Carga da série ${index + 1}`}
                value={set.load}
                step={step}
                unit={unit}
                onChange={(value) => updateSet(index, { load: value })}
              />
              <input
                type="number"
                inputMode="numeric"
                aria-label={`Repetições da série ${index + 1}`}
                placeholder="reps"
                value={set.reps ?? ""}
                onChange={(event) =>
                  updateSet(index, {
                    reps:
                      event.target.value === ""
                        ? null
                        : Number(event.target.value),
                  })
                }
                className="tnum h-11 w-24 rounded-xl border border-border bg-surface text-center text-lg font-semibold"
              />
            </div>

            <div className="mt-2 flex items-center gap-1.5">
              <span className="text-xs uppercase tracking-wide text-muted">
                RIR
              </span>
              {RIR_OPTIONS.map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={set.rir === value}
                  onClick={() =>
                    updateSet(index, { rir: set.rir === value ? null : value })
                  }
                  className={cn(
                    "h-8 min-w-9 rounded-lg border px-2 text-sm",
                    set.rir === value
                      ? "border-accent/50 bg-accent/10 font-medium text-accent"
                      : "border-border bg-surface text-muted",
                  )}
                >
                  {value === 3 ? "3+" : value}
                </button>
              ))}
            </div>
          </div>
        ))}

        <button
          type="button"
          onClick={() =>
            setSets((current) => [
              ...current,
              {
                load: current[current.length - 1]?.load ?? item.suggestedLoad,
                reps: null,
                rir: null,
              },
            ])
          }
          className="text-xs font-medium text-accent"
        >
          + adicionar série
        </button>
      </div>

      <RestTimerButtons configured={config.restSeconds} />

      {error ? (
        <p role="alert" className="text-sm text-rose-500">
          {error}
        </p>
      ) : null}

      <Button
        size="lg"
        className="w-full"
        onClick={save}
        disabled={pending}
      >
        {pending ? "Salvando…" : "Salvar exercício"}
      </Button>
    </Card>
  );
}
