import Link from "next/link";
import { notFound } from "next/navigation";

import { ApplyRecommendedButton } from "@/components/apply-recommended-button";
import { ExerciseConfigForm } from "@/components/exercise-config-form";
import { PageHeader } from "@/components/page-header";
import { ProgressChart } from "@/components/progress-chart";
import { StatusBadge } from "@/components/ui/badge";
import { Card, SectionTitle, Stat } from "@/components/ui/card";
import {
  formatDate,
  formatLoad,
  formatRange,
  formatReps,
} from "@/lib/format";
import { getExerciseProgression } from "@/server/queries/exercises";
import { getProgressionRules } from "@/server/queries/workouts";

export const dynamic = "force-dynamic";

export default async function ExercisePage({
  params,
}: PageProps<"/exercicios/[id]">) {
  const { id } = await params;
  const [item, rules] = await Promise.all([
    getExerciseProgression(id),
    getProgressionRules(),
  ]);
  if (!item) notFound();

  const { exercise, config, progression, history, best, last } = item;
  const chronological = [...history].reverse();
  const loadPoints = chronological.map((entry) => ({
    date: entry.date,
    value: entry.load,
    detail: formatReps(entry.reps),
  }));
  const repPoints = chronological.map((entry) => ({
    date: entry.date,
    value: entry.reps.reduce((sum, value) => sum + value, 0),
    detail: formatReps(entry.reps),
  }));
  const volumePoints = chronological.map((entry) => ({
    date: entry.date,
    value: Math.round(entry.volume),
    detail: formatReps(entry.reps),
  }));

  return (
    <main>
      <PageHeader
        backHref={`/treinos/${item.workout.id}`}
        eyebrow={`${item.workout.name} · ${exercise.muscleGroup}`}
        title={exercise.name}
        subtitle={`${config.sets} séries · ${formatRange(config.minReps, config.maxReps)} reps · incremento ${formatLoad(config.increment, exercise.loadType)}`}
      />

      <Card className="space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-widest text-muted">
              O que fazer hoje
            </p>
            <p className="text-2xl font-semibold">
              {formatLoad(item.suggestedLoad, exercise.loadType)}
            </p>
            <p className="tnum text-sm text-muted">
              meta {formatReps(progression.repTargets)}
            </p>
          </div>
          <StatusBadge status={progression.status} label={progression.title} />
        </div>

        <p className="text-sm text-muted">{progression.message}</p>

        {last ? (
          <p className="tnum rounded-xl bg-surface-2 p-3 text-sm">
            <span className="text-muted">Último treino · </span>
            {formatDate(last.date)} — {formatLoad(last.load, exercise.loadType)}{" "}
            — {formatReps(last.reps)}
          </p>
        ) : null}

        {progression.loadChanged && progression.recommendedLoad != null ? (
          <ApplyRecommendedButton
            workoutExerciseId={item.workoutExerciseId}
            label={`Usar ${formatLoad(progression.recommendedLoad, exercise.loadType)} como carga atual`}
          />
        ) : null}
      </Card>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Stat
          label="Carga atual"
          value={formatLoad(config.currentLoad, exercise.loadType)}
        />
        <Stat
          label="Referência"
          value={formatLoad(config.referenceLoad, exercise.loadType)}
        />
        <Stat
          label="Melhor carga"
          value={formatLoad(best.load, exercise.loadType)}
        />
        <Stat
          label="Melhor série"
          value={best.reps != null ? `${best.reps} reps` : "—"}
        />
      </div>

      <section className="mt-6 space-y-4">
        <SectionTitle>Evolução</SectionTitle>
        <Card className="space-y-5">
          <ProgressChart
            title="Carga"
            points={loadPoints}
            format={{ kind: "load", loadType: exercise.loadType }}
          />
          <ProgressChart
            title="Repetições totais"
            points={repPoints}
            format={{ kind: "reps", loadType: exercise.loadType }}
          />
          <ProgressChart
            title="Volume por sessão"
            points={volumePoints}
            format={{ kind: "volume", loadType: exercise.loadType }}
          />
        </Card>
      </section>

      <section className="mt-6 space-y-3">
        <SectionTitle>Histórico completo</SectionTitle>
        {history.length === 0 ? (
          <Card className="text-sm text-muted">
            Nenhuma sessão registrada ainda.
          </Card>
        ) : (
          <div className="space-y-2">
            {history.map((entry) => (
              <Link
                key={entry.exerciseSessionId}
                href={`/historico/${entry.workoutSessionId}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3"
              >
                <div>
                  <p className="tnum text-sm font-medium">
                    {formatLoad(entry.load, exercise.loadType)} —{" "}
                    {formatReps(entry.reps)}
                  </p>
                  <p className="text-xs text-muted">
                    {formatDate(entry.date)}
                    {entry.warmupSets.length > 0
                      ? ` · ${entry.warmupSets.length} aquecimento(s)`
                      : ""}
                  </p>
                </div>
                <StatusBadge status={entry.status} />
              </Link>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6 space-y-3">
        <SectionTitle>Configuração</SectionTitle>
        <Card>
          <ExerciseConfigForm
            workoutExerciseId={item.workoutExerciseId}
            loadType={exercise.loadType}
            rules={rules.map((rule) => ({
              id: rule.id,
              name: rule.name,
              description: rule.description,
            }))}
            initial={{
              sets: config.sets,
              minReps: config.minReps,
              maxReps: config.maxReps,
              currentLoad: config.currentLoad,
              referenceLoad: config.referenceLoad,
              increment: config.increment,
              restSeconds: config.restSeconds,
              notes: config.notes,
              progressionRuleId:
                rules.find((rule) => rule.name === config.ruleName)?.id ?? null,
            }}
          />
        </Card>
      </section>
    </main>
  );
}
