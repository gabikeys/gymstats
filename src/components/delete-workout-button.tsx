"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { deleteWorkout } from "@/server/actions/workouts";

export function DeleteWorkoutButton({
  workoutId,
  workoutName,
}: {
  workoutId: string;
  workoutName: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-1">
      <Button
        variant="danger"
        className="w-full"
        disabled={pending}
        onClick={() => {
          if (
            !window.confirm(
              `Excluir "${workoutName}"? Todas as sessões registradas deste treino serão apagadas.`,
            )
          ) {
            return;
          }
          startTransition(async () => {
            const result = await deleteWorkout(workoutId);
            if (result.ok) router.push("/treinos");
            else setError(result.error);
          });
        }}
      >
        {pending ? "Excluindo…" : "Excluir treino"}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-rose-500">
          {error}
        </p>
      ) : null}
    </div>
  );
}
