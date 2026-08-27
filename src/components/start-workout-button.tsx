"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { startSession } from "@/server/actions/sessions";
import { cn } from "@/lib/utils";

export function StartWorkoutButton({
  workoutId,
  label = "Começar treino",
  variant = "primary",
  size = "lg",
  className,
}: {
  workoutId: string;
  label?: string;
  variant?: "primary" | "secondary" | "outline";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  return (
    <div className={cn("space-y-2", className)}>
      <Button
        variant={variant}
        size={size}
        disabled={pending}
        className="w-full"
        onClick={() =>
          startTransition(async () => {
            setError(null);
            const result = await startSession(workoutId);
            if (result.ok) {
              router.push(`/sessao/${result.data.sessionId}`);
            } else {
              setError(result.error);
            }
          })
        }
      >
        {pending ? "Abrindo…" : label}
      </Button>
      {error ? (
        <p role="alert" className="text-sm text-rose-500">
          {error}
        </p>
      ) : null}
    </div>
  );
}
