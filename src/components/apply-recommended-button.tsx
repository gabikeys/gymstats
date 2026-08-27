"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { applyRecommendedLoad } from "@/server/actions/workouts";

export function ApplyRecommendedButton({
  workoutExerciseId,
  label,
}: {
  workoutExerciseId: string;
  label: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className="space-y-1">
      <Button
        variant="outline"
        size="sm"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            const result = await applyRecommendedLoad(workoutExerciseId);
            if (result.ok) router.refresh();
            else setError(result.error);
          })
        }
      >
        {pending ? "Aplicando…" : label}
      </Button>
      {error ? (
        <p role="alert" className="text-xs text-rose-500">
          {error}
        </p>
      ) : null}
    </div>
  );
}
