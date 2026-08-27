"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { createWorkout, updateWorkout } from "@/server/actions/workouts";

export function WorkoutForm({
  workoutId,
  initial,
}: {
  workoutId?: string;
  initial?: { name: string; focus: string; notes: string | null };
}) {
  const router = useRouter();
  const [name, setName] = useState(initial?.name ?? "");
  const [focus, setFocus] = useState(initial?.focus ?? "");
  const [notes, setNotes] = useState(initial?.notes ?? "");
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function submit() {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const payload = { name, focus, notes: notes || null };

      if (workoutId) {
        const result = await updateWorkout({ workoutId, ...payload });
        if (!result.ok) {
          setError(result.error);
          return;
        }
        setMessage("Treino atualizado.");
        router.refresh();
        return;
      }

      const result = await createWorkout(payload);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      router.push(`/treinos/${result.data.workoutId}`);
    });
  }

  return (
    <div className="space-y-3">
      <Field label="Nome" hint="Ex.: Treino A">
        <Input
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Treino G"
        />
      </Field>
      <Field label="Foco" hint="Ex.: Costas / Bíceps">
        <Input
          value={focus}
          onChange={(event) => setFocus(event.target.value)}
          placeholder="Peito / Tríceps"
        />
      </Field>
      <Field label="Observações">
        <Textarea
          value={notes}
          onChange={(event) => setNotes(event.target.value)}
          placeholder="Opcional"
        />
      </Field>

      {error ? (
        <p role="alert" className="text-sm text-rose-500">
          {error}
        </p>
      ) : null}
      {message ? (
        <p role="status" className="text-sm text-emerald-500">
          {message}
        </p>
      ) : null}

      <Button className="w-full" onClick={submit} disabled={pending}>
        {pending ? "Salvando…" : workoutId ? "Salvar treino" : "Criar treino"}
      </Button>
    </div>
  );
}
