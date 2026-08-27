import Link from "next/link";

import { Greeting } from "@/components/greeting";
import { PageHeader } from "@/components/page-header";
import { StartWorkoutButton } from "@/components/start-workout-button";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, EmptyState, SectionTitle, Stat } from "@/components/ui/card";
import {
  formatLoad,
  formatNumber,
  formatRelativeDay,
  plural,
} from "@/lib/format";
import {
  getDashboardData,
  getSuggestedWorkout,
  getTodaySession,
  getWeekStats,
} from "@/server/queries/dashboard";
import { getActiveSession } from "@/server/queries/sessions";
import { getWorkouts } from "@/server/queries/workouts";

export const dynamic = "force-dynamic";

export default async function TodayPage() {
  const [active, suggested, workouts, week, todaySession, dashboard] =
    await Promise.all([
      getActiveSession(),
      getSuggestedWorkout(),
      getWorkouts(),
      getWeekStats(),
      getTodaySession(),
      getDashboardData(),
    ]);

  const ready = dashboard.readyToIncrease.slice(0, 4);

  return (
    <main>
      <PageHeader
        eyebrow={<Greeting />}
        title="Treino de hoje"
        subtitle={
          todaySession && todaySession.status === "COMPLETED"
            ? `Você já treinou hoje: ${todaySession.workout.name}`
            : "O que fazer agora, com a carga certa."
        }
      />

      {workouts.length === 0 ? (
        <EmptyState
          title="Nenhum treino cadastrado"
          description="Crie seu primeiro treino para começar a registrar cargas."
          action={<ButtonLink href="/treinos/novo">Criar treino</ButtonLink>}
        />
      ) : active ? (
        <Card className="border-accent/40 bg-accent/5">
          <p className="text-xs font-semibold uppercase tracking-widest text-accent">
            Treino em andamento
          </p>
          <h2 className="mt-1 text-xl font-semibold">
            {active.workout.name} — {active.workout.focus}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {plural(active.exercises.length, "exercício", "exercícios")}{" "}
            {active.exercises.length === 1 ? "registrado" : "registrados"} ·
            iniciado {formatRelativeDay(active.date)}
          </p>
          <ButtonLink
            href={`/sessao/${active.id}`}
            size="lg"
            className="mt-4 w-full"
          >
            Continuar treino
          </ButtonLink>
        </Card>
      ) : suggested ? (
        <Card>
          <p className="text-xs font-semibold uppercase tracking-widest text-muted">
            Sugestão de hoje
          </p>
          <h2 className="mt-1 text-xl font-semibold">{suggested.name}</h2>
          <p className="text-sm text-muted">{suggested.focus}</p>
          <p className="mt-3 text-sm text-muted">
            {plural(
              workouts.find((item) => item.id === suggested.id)
                ?.exerciseCount ?? 0,
              "exercício",
              "exercícios",
            )}{" "}
            ·{" "}
            {plural(
              workouts.find((item) => item.id === suggested.id)?.totalSets ?? 0,
              "série prevista",
              "séries previstas",
            )}
          </p>
          <StartWorkoutButton workoutId={suggested.id} className="mt-4" />
        </Card>
      ) : null}

      <section className="mt-6 space-y-3">
        <SectionTitle>Sua semana</SectionTitle>
        <div className="grid grid-cols-3 gap-2">
          <Stat label="Treinos" value={week.sessions} />
          <Stat label="Séries" value={week.workingSets} />
          <Stat
            label="Volume"
            value={`${formatNumber(Math.round(week.volume))}`}
            hint="kg levantados"
          />
        </div>
      </section>

      {ready.length > 0 ? (
        <section className="mt-6 space-y-3">
          <SectionTitle
            action={
              <Link href="/dashboard" className="text-xs text-accent">
                ver tudo
              </Link>
            }
          >
            Prontos para subir carga
          </SectionTitle>
          <div className="space-y-2">
            {ready.map((item) => (
              <Link
                key={item.workoutExerciseId}
                href={`/exercicios/${item.workoutExerciseId}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3"
              >
                <div className="min-w-0">
                  <p className="truncate font-medium">{item.name}</p>
                  <p className="text-xs text-muted">
                    {item.workoutName} · {formatLoad(item.from, item.loadType)} →{" "}
                    <span className="font-medium text-text">
                      {formatLoad(item.to, item.loadType)}
                    </span>
                  </p>
                </div>
                <StatusBadge status="INCREASE" />
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="mt-6 space-y-3">
        <SectionTitle
          action={
            <Link href="/treinos" className="text-xs text-accent">
              editar
            </Link>
          }
        >
          Escolher outro treino
        </SectionTitle>
        <div className="space-y-2">
          {workouts.map((workout) => (
            <div
              key={workout.id}
              className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-3"
            >
              <Link href={`/treinos/${workout.id}`} className="min-w-0 flex-1">
                <p className="font-medium">
                  {workout.name}
                  <span className="ml-2 text-sm font-normal text-muted">
                    {workout.focus}
                  </span>
                </p>
                <p className="text-xs text-muted">
                  {plural(workout.exerciseCount, "exercício", "exercícios")} ·{" "}
                  {workout.lastDoneAt
                    ? `último ${formatRelativeDay(workout.lastDoneAt)}`
                    : "nunca registrado"}
                </p>
              </Link>
              <StartWorkoutButton
                workoutId={workout.id}
                label="Iniciar"
                variant="secondary"
                size="sm"
                className="w-auto shrink-0"
              />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
