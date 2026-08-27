import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { StartWorkoutButton } from "@/components/start-workout-button";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/card";
import { formatRelativeDay, plural } from "@/lib/format";
import { getWorkouts } from "@/server/queries/workouts";

export const dynamic = "force-dynamic";

export default async function WorkoutsPage() {
  const workouts = await getWorkouts();

  return (
    <main>
      <PageHeader
        title="Treinos"
        subtitle="Monte a rotina, ajuste séries, faixas e incrementos."
        action={
          <ButtonLink href="/treinos/novo" size="sm" variant="secondary">
            Novo
          </ButtonLink>
        }
      />

      {workouts.length === 0 ? (
        <EmptyState
          title="Nenhum treino cadastrado"
          description="Crie um treino e adicione seus exercícios."
          action={<ButtonLink href="/treinos/novo">Criar treino</ButtonLink>}
        />
      ) : (
        <ul className="space-y-2">
          {workouts.map((workout) => (
            <li
              key={workout.id}
              className="rounded-2xl border border-border bg-surface p-4"
            >
              <div className="flex items-start justify-between gap-3">
                <Link href={`/treinos/${workout.id}`} className="min-w-0">
                  <p className="font-semibold">{workout.name}</p>
                  <p className="text-sm text-muted">{workout.focus}</p>
                  <p className="mt-1 text-xs text-muted">
                    {plural(workout.exerciseCount, "exercício", "exercícios")} ·{" "}
                    {plural(workout.totalSets, "série", "séries")} ·{" "}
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
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
