"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field, Input, Select } from "@/components/ui/input";
import type { LoadType } from "@/domain/types";
import { formatLoad, formatRange } from "@/lib/format";
import {
  addExerciseToWorkout,
  moveWorkoutExercise,
  removeWorkoutExercise,
} from "@/server/actions/workouts";
import type { WorkoutEditorItem } from "@/server/queries/workouts";

const LOAD_TYPES: { value: LoadType; label: string }[] = [
  { value: "TOTAL_KG", label: "Carga total (kg)" },
  { value: "PER_SIDE_KG", label: "Por lado da barra (kg/lado)" },
  { value: "DUMBBELL_KG", label: "Halter (kg cada)" },
  { value: "PLATES", label: "Placas do stack" },
];

export function WorkoutExerciseEditor({
  workoutId,
  items,
  catalog,
}: {
  workoutId: string;
  items: WorkoutEditorItem[];
  catalog: { id: string; name: string; muscleGroup: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<"catalog" | "new">("catalog");
  const [exerciseId, setExerciseId] = useState("");
  const [name, setName] = useState("");
  const [muscleGroup, setMuscleGroup] = useState("");
  const [loadType, setLoadType] = useState<LoadType>("TOTAL_KG");

  const available = catalog.filter(
    (entry) => !items.some((item) => item.exercise.id === entry.id),
  );

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const result = await action();
      if (!result.ok) setError(result.error ?? "Não foi possível concluir");
      else router.refresh();
    });
  }

  function add() {
    if (mode === "catalog") {
      if (!exerciseId) {
        setError("Escolha um exercício do catálogo");
        return;
      }
      run(() => addExerciseToWorkout({ workoutId, exerciseId }));
      setExerciseId("");
    } else {
      if (!name.trim() || !muscleGroup.trim()) {
        setError("Informe nome e grupo muscular");
        return;
      }
      run(() =>
        addExerciseToWorkout({
          workoutId,
          name: name.trim(),
          muscleGroup: muscleGroup.trim(),
          loadType,
        }),
      );
      setName("");
      setMuscleGroup("");
    }
  }

  return (
    <div className="space-y-3">
      {items.length === 0 ? (
        <Card className="text-sm text-muted">
          Nenhum exercício neste treino ainda. Adicione o primeiro abaixo.
        </Card>
      ) : (
        <ul className="space-y-2">
          {items.map((item, index) => (
            <li
              key={item.workoutExerciseId}
              className="flex items-center gap-2 rounded-2xl border border-border bg-surface p-3"
            >
              <div className="flex flex-col gap-1">
                <button
                  type="button"
                  aria-label={`Mover ${item.exercise.name} para cima`}
                  disabled={pending || index === 0}
                  onClick={() =>
                    run(() =>
                      moveWorkoutExercise(item.workoutExerciseId, "up"),
                    )
                  }
                  className="h-6 w-7 rounded border border-border text-xs disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  aria-label={`Mover ${item.exercise.name} para baixo`}
                  disabled={pending || index === items.length - 1}
                  onClick={() =>
                    run(() =>
                      moveWorkoutExercise(item.workoutExerciseId, "down"),
                    )
                  }
                  className="h-6 w-7 rounded border border-border text-xs disabled:opacity-30"
                >
                  ↓
                </button>
              </div>

              <Link
                href={`/exercicios/${item.workoutExerciseId}`}
                className="min-w-0 flex-1"
              >
                <p className="truncate font-medium">{item.exercise.name}</p>
                <p className="tnum text-xs text-muted">
                  {item.config.sets} ×{" "}
                  {formatRange(item.config.minReps, item.config.maxReps)} ·{" "}
                  {formatLoad(item.config.currentLoad, item.exercise.loadType)} ·
                  incremento{" "}
                  {formatLoad(item.config.increment, item.exercise.loadType, {
                    short: true,
                  })}
                </p>
              </Link>

              <button
                type="button"
                aria-label={`Remover ${item.exercise.name}`}
                disabled={pending}
                onClick={() => {
                  if (
                    !window.confirm(
                      `Remover "${item.exercise.name}" deste treino? O histórico registrado será apagado.`,
                    )
                  ) {
                    return;
                  }
                  run(() => removeWorkoutExercise(item.workoutExerciseId));
                }}
                className="h-9 w-9 shrink-0 rounded-lg text-muted"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}

      <Card className="space-y-3">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setMode("catalog")}
            className={`flex-1 rounded-lg px-3 py-2 text-sm ${mode === "catalog" ? "bg-surface-2 font-medium" : "text-muted"}`}
          >
            Do catálogo
          </button>
          <button
            type="button"
            onClick={() => setMode("new")}
            className={`flex-1 rounded-lg px-3 py-2 text-sm ${mode === "new" ? "bg-surface-2 font-medium" : "text-muted"}`}
          >
            Novo exercício
          </button>
        </div>

        {mode === "catalog" ? (
          <Field label="Exercício">
            <Select
              value={exerciseId}
              onChange={(event) => setExerciseId(event.target.value)}
            >
              <option value="">Selecione…</option>
              {available.map((entry) => (
                <option key={entry.id} value={entry.id}>
                  {entry.name} ({entry.muscleGroup})
                </option>
              ))}
            </Select>
          </Field>
        ) : (
          <div className="space-y-3">
            <Field label="Nome">
              <Input
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Remada unilateral"
              />
            </Field>
            <Field label="Grupo muscular">
              <Input
                value={muscleGroup}
                onChange={(event) => setMuscleGroup(event.target.value)}
                placeholder="Costas"
              />
            </Field>
            <Field label="Tipo de carga">
              <Select
                value={loadType}
                onChange={(event) =>
                  setLoadType(event.target.value as LoadType)
                }
              >
                {LOAD_TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
        )}

        {error ? (
          <p role="alert" className="text-sm text-rose-500">
            {error}
          </p>
        ) : null}

        <Button className="w-full" onClick={add} disabled={pending}>
          {pending ? "Adicionando…" : "Adicionar exercício"}
        </Button>
      </Card>
    </div>
  );
}
