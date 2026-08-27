import { PageHeader } from "@/components/page-header";
import { WorkoutForm } from "@/components/workout-form";
import { Card } from "@/components/ui/card";

export default function NewWorkoutPage() {
  return (
    <main>
      <PageHeader
        backHref="/treinos"
        title="Novo treino"
        subtitle="Depois de criar, adicione os exercícios."
      />
      <Card>
        <WorkoutForm />
      </Card>
    </main>
  );
}
