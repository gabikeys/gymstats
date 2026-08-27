import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { ProgressChart } from "@/components/progress-chart";
import { StatusBadge } from "@/components/ui/badge";
import { Card, EmptyState, SectionTitle, Stat } from "@/components/ui/card";
import type { MoverItem } from "@/server/queries/dashboard";
import { formatNumber, formatRelativeDay } from "@/lib/format";
import {
  getDashboardData,
  getSuggestedWorkout,
  getTodaySession,
  getWeekStats,
} from "@/server/queries/dashboard";

export const dynamic = "force-dynamic";

function MoverList({
  items,
  emptyLabel,
}: {
  items: MoverItem[];
  emptyLabel: string;
}) {
  if (items.length === 0) {
    return <p className="px-1 text-sm text-muted">{emptyLabel}</p>;
  }
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={`${item.workoutExerciseId}-${item.detail}`}>
          <Link
            href={`/exercicios/${item.workoutExerciseId}`}
            className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3"
          >
            <div className="min-w-0">
              <p className="truncate font-medium">{item.name}</p>
              <p className="tnum text-xs text-muted">
                {item.workoutName} · {item.detail}
              </p>
            </div>
            <StatusBadge status={item.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function DashboardPage() {
  const [dashboard, week, today, suggested] = await Promise.all([
    getDashboardData(),
    getWeekStats(),
    getTodaySession(),
    getSuggestedWorkout(),
  ]);

  // O gráfico geral acompanha o exercício com histórico mais longo.
  const featured = [...dashboard.progressions]
    .filter((item) => item.history.length >= 2)
    .sort((a, b) => b.history.length - a.history.length)[0];

  return (
    <main>
      <PageHeader
        title="Evolução"
        subtitle="O que subiu, o que travou e o que vem a seguir."
      />

      <div className="grid grid-cols-2 gap-2">
        <Stat
          label="Hoje"
          value={today ? today.workout.name : "—"}
          hint={today ? formatRelativeDay(today.date) : "sem treino registrado"}
        />
        <Stat
          label="Próximo treino"
          value={suggested?.name ?? "—"}
          hint={suggested?.focus}
        />
        <Stat label="Séries na semana" value={week.workingSets} />
        <Stat
          label="Volume na semana"
          value={formatNumber(Math.round(week.volume))}
          hint="kg"
        />
      </div>

      <section className="mt-6 space-y-3">
        <SectionTitle>Prontos para aumentar carga</SectionTitle>
        <MoverList
          items={dashboard.readyToIncrease}
          emptyLabel="Nenhum exercício fechou a faixa ainda. Continue somando repetições."
        />
      </section>

      <section className="mt-6 space-y-3">
        <SectionTitle>Aumentaram a carga</SectionTitle>
        <MoverList
          items={dashboard.increasedLoad}
          emptyLabel="Nenhum aumento de carga entre as duas últimas sessões."
        />
      </section>

      <section className="mt-6 space-y-3">
        <SectionTitle>Aumentaram as repetições</SectionTitle>
        <MoverList
          items={dashboard.increasedReps}
          emptyLabel="Nenhum ganho de repetições na mesma carga ainda."
        />
      </section>

      <section className="mt-6 space-y-3">
        <SectionTitle>Estagnados</SectionTitle>
        <MoverList
          items={dashboard.stagnant}
          emptyLabel="Nada travado por três sessões ou mais. Bom sinal."
        />
      </section>

      {dashboard.needsSetup.length > 0 ? (
        <section className="mt-6 space-y-3">
          <SectionTitle>Falta cadastrar carga</SectionTitle>
          <ul className="space-y-2">
            {dashboard.needsSetup.map((item) => (
              <li key={item.workoutExerciseId}>
                <Link
                  href={`/exercicios/${item.workoutExerciseId}`}
                  className="block rounded-2xl border border-dashed border-border bg-surface p-3"
                >
                  <p className="font-medium">{item.name}</p>
                  <p className="text-xs text-muted">
                    {item.workoutName} · defina a carga inicial
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="mt-6 space-y-3">
        <SectionTitle>Progressão em destaque</SectionTitle>
        {featured ? (
          <Card className="space-y-4">
            <div>
              <p className="font-medium">{featured.exercise.name}</p>
              <p className="text-xs text-muted">
                {featured.workout.name} · {featured.history.length} sessões
              </p>
            </div>
            <ProgressChart
              title="Carga"
              points={[...featured.history]
                .reverse()
                .map((entry) => ({
                  date: entry.date,
                  value: entry.load,
                  detail: entry.reps.join("/"),
                }))}
              format={{ kind: "load", loadType: featured.exercise.loadType }}
            />
            <Link
              href={`/exercicios/${featured.workoutExerciseId}`}
              className="text-sm text-accent"
            >
              ver histórico completo
            </Link>
          </Card>
        ) : (
          <EmptyState
            title="Ainda sem dados suficientes"
            description="Registre pelo menos duas sessões de um exercício para ver a curva de progressão."
          />
        )}
      </section>
    </main>
  );
}
