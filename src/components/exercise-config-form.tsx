"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/input";
import { NumberStepper } from "@/components/ui/number-stepper";
import type { LoadType } from "@/domain/types";
import { loadUnit } from "@/lib/format";
import { updateExerciseConfig } from "@/server/actions/workouts";

export interface ConfigFormValues {
  sets: number;
  minReps: number;
  maxReps: number;
  currentLoad: number | null;
  referenceLoad: number | null;
  increment: number;
  restSeconds: number;
  notes: string | null;
  progressionRuleId: string | null;
}

export function ExerciseConfigForm({
  workoutExerciseId,
  loadType,
  initial,
  rules,
}: {
  workoutExerciseId: string;
  loadType: LoadType;
  initial: ConfigFormValues;
  rules: { id: string; name: string; description: string | null }[];
}) {
  const [values, setValues] = useState<ConfigFormValues>(initial);
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const unit = loadUnit(loadType);

  function set<K extends keyof ConfigFormValues>(
    key: K,
    value: ConfigFormValues[K],
  ) {
    setValues((current) => ({ ...current, [key]: value }));
    setMessage(null);
  }

  function submit() {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await updateExerciseConfig({
        workoutExerciseId,
        sets: values.sets,
        minReps: values.minReps,
        maxReps: values.maxReps,
        currentLoad: values.currentLoad,
        referenceLoad: values.referenceLoad,
        increment: values.increment,
        restSeconds: values.restSeconds,
        notes: values.notes,
        progressionRuleId: values.progressionRuleId,
      });
      if (result.ok) setMessage("Configuração salva.");
      else setError(result.error);
    });
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2">
        <Field label="Séries">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={12}
            value={values.sets}
            onChange={(event) => set("sets", Number(event.target.value))}
            className="tnum text-center"
          />
        </Field>
        <Field label="Reps mín.">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            value={values.minReps}
            onChange={(event) => set("minReps", Number(event.target.value))}
            className="tnum text-center"
          />
        </Field>
        <Field label="Reps máx.">
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            value={values.maxReps}
            onChange={(event) => set("maxReps", Number(event.target.value))}
            className="tnum text-center"
          />
        </Field>
      </div>

      <Field label={`Carga de trabalho (${unit})`}>
        <NumberStepper
          label="Carga de trabalho"
          value={values.currentLoad}
          step={values.increment || 1}
          unit={unit}
          onChange={(value) => set("currentLoad", value)}
        />
      </Field>

      <Field
        label={`Peso máximo / referência (${unit})`}
        hint="Sua melhor marca pessoal neste exercício. Opcional."
      >
        <NumberStepper
          label="Peso de referência"
          value={values.referenceLoad}
          step={values.increment || 1}
          unit={unit}
          onChange={(value) => set("referenceLoad", value)}
        />
      </Field>

      <div className="grid grid-cols-2 gap-2">
        <Field
          label={`Incremento (${unit})`}
          hint="O menor salto disponível na sua academia."
        >
          <Input
            type="number"
            inputMode="decimal"
            step="0.25"
            min={0.25}
            value={values.increment}
            onChange={(event) => set("increment", Number(event.target.value))}
            className="tnum text-center"
          />
        </Field>
        <Field label="Descanso (s)">
          <Input
            type="number"
            inputMode="numeric"
            step={15}
            min={0}
            value={values.restSeconds}
            onChange={(event) => set("restSeconds", Number(event.target.value))}
            className="tnum text-center"
          />
        </Field>
      </div>

      {rules.length > 0 ? (
        <Field
          label="Regra de progressão"
          hint={
            rules.find((rule) => rule.id === values.progressionRuleId)
              ?.description ?? undefined
          }
        >
          <Select
            value={values.progressionRuleId ?? ""}
            onChange={(event) =>
              set("progressionRuleId", event.target.value || null)
            }
          >
            {rules.map((rule) => (
              <option key={rule.id} value={rule.id}>
                {rule.name}
              </option>
            ))}
          </Select>
        </Field>
      ) : null}

      <Field label="Observações">
        <Textarea
          value={values.notes ?? ""}
          placeholder="Pegada, altura do banco, ajuste da máquina…"
          onChange={(event) => set("notes", event.target.value || null)}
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
        {pending ? "Salvando…" : "Salvar configuração"}
      </Button>
    </div>
  );
}
