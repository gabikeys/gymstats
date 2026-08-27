import { z } from "zod";

export const idSchema = z.string().min(1, "Identificador inválido");

export const loadSchema = z
  .number({ error: "Informe a carga" })
  .min(0, "A carga não pode ser negativa")
  .max(2000, "Carga fora do razoável");

export const repsSchema = z
  .number({ error: "Informe as repetições" })
  .int("Repetições devem ser um número inteiro")
  .min(1, "Registre pelo menos 1 repetição")
  .max(200, "Repetições fora do razoável");

export const rirSchema = z
  .number()
  .int()
  .min(0)
  .max(5)
  .nullable()
  .optional();

export const setSchema = z.object({
  load: loadSchema,
  reps: repsSchema,
  rir: rirSchema,
});

export const saveExerciseSessionSchema = z.object({
  workoutSessionId: idSchema,
  workoutExerciseId: idSchema,
  workingSets: z
    .array(setSchema)
    .min(1, "Registre ao menos uma série válida")
    .max(20, "Máximo de 20 séries"),
  warmupSets: z.array(setSchema.omit({ rir: true })).max(10).default([]),
  notes: z.string().max(500).nullable().optional(),
});

export const exerciseConfigSchema = z.object({
  workoutExerciseId: idSchema,
  sets: z.number().int().min(1, "Mínimo de 1 série").max(12),
  minReps: z.number().int().min(1).max(100),
  maxReps: z.number().int().min(1).max(100),
  currentLoad: loadSchema.nullable(),
  referenceLoad: loadSchema.nullable(),
  increment: z
    .number()
    .min(0.25, "O incremento precisa ser maior que zero")
    .max(100),
  restSeconds: z.number().int().min(0).max(600),
  notes: z.string().max(500).nullable().optional(),
  progressionRuleId: idSchema.nullable().optional(),
});

export const workoutSchema = z.object({
  name: z.string().min(1, "Dê um nome ao treino").max(60),
  focus: z.string().min(1, "Descreva o foco do treino").max(80),
  notes: z.string().max(500).nullable().optional(),
});

export const newExerciseSchema = z.object({
  workoutId: idSchema,
  /** Exercício já existente no catálogo. */
  exerciseId: idSchema.optional(),
  /** Ou um exercício novo, criado na hora. */
  name: z.string().min(1).max(80).optional(),
  muscleGroup: z.string().min(1).max(40).optional(),
  loadType: z
    .enum(["TOTAL_KG", "PER_SIDE_KG", "DUMBBELL_KG", "PLATES"])
    .optional(),
});

export type SaveExerciseSessionInput = z.input<
  typeof saveExerciseSessionSchema
>;
export type ExerciseConfigInput = z.infer<typeof exerciseConfigSchema>;

/** Resultado padrão das Server Actions. */
export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; error: string };

export function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Dados inválidos";
}
