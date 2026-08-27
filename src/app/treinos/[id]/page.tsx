import { notFound } from "next/navigation";

import { DeleteWorkoutButton } from "@/components/delete-workout-button";
import { PageHeader } from "@/components/page-header";
import { StartWorkoutButton } from "@/components/start-workout-button";
import { WorkoutExerciseEditor } from "@/components/workout-exercise-editor";
import { WorkoutForm } from "@/components/workout-form";
import { Card, SectionTitle } from "@/components/ui/card";
import { plural } from "@/lib/format";
import { getExerciseCatalog, getWorkoutEditor } from "@/server/queries/workouts";

export const dynamic = "force-dynamic";

export default async function WorkoutEditorPage({
  params,
}: PageProps<"/treinos/[id]">) {
  const { id } = await params;
  const [workout, catalog] = await Promise.all([
    getWorkoutEditor(id),
    getExerciseCatalog(),
  ]);
  if (!workout) notFound();

  return (
    <main>
      <PageHeader
        backHref="/treinos"
        eyebrow={workout.name}
        title={workout.focus}
        subtitle={plural(workout.items.length, "exercício", "exercícios")}
      />

      <StartWorkoutButton workoutId={workout.id} label="Começar este treino" />

      <section className="mt-6 space-y-3">
        <SectionTitle>Exercícios</SectionTitle>
        <p className="px-1 text-xs text-muted">
          Toque em um exercício para ajustar séries, faixa de repetições, carga e
          incremento.
        </p>
        <WorkoutExerciseEditor
          workoutId={workout.id}
          items={workout.items}
          catalog={catalog}
        />
      </section>

      <section className="mt-6 space-y-3">
        <SectionTitle>Dados do treino</SectionTitle>
        <Card>
          <WorkoutForm
            workoutId={workout.id}
            initial={{
              name: workout.name,
              focus: workout.focus,
              notes: workout.notes,
            }}
          />
        </Card>
      </section>

      <section className="mt-6">
        <DeleteWorkoutButton workoutId={workout.id} workoutName={workout.name} />
      </section>
    </main>
  );
}
