"use server";

import { revalidatePath } from "next/cache";

import { prisma } from "@/server/db";
import { getExerciseProgression } from "@/server/queries/exercises";

import {
  exerciseConfigSchema,
  fail,
  firstIssue,
  idSchema,
  newExerciseSchema,
  workoutSchema,
  type ActionResult,
  type ExerciseConfigInput,
} from "./schemas";

function revalidateAll() {
  revalidatePath("/", "layout");
}

export async function createWorkout(input: {
  name: string;
  focus: string;
  notes?: string | null;
}): Promise<ActionResult<{ workoutId: string }>> {
  const parsed = workoutSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const duplicate = await prisma.workout.findUnique({
    where: { name: parsed.data.name },
  });
  if (duplicate) return fail("Já existe um treino com esse nome");

  const last = await prisma.workout.findFirst({ orderBy: { order: "desc" } });
  const workout = await prisma.workout.create({
    data: {
      name: parsed.data.name,
      focus: parsed.data.focus,
      notes: parsed.data.notes ?? null,
      order: (last?.order ?? 0) + 1,
    },
  });

  revalidateAll();
  return { ok: true, data: { workoutId: workout.id } };
}

export async function updateWorkout(input: {
  workoutId: string;
  name: string;
  focus: string;
  notes?: string | null;
}): Promise<ActionResult> {
  const id = idSchema.safeParse(input.workoutId);
  if (!id.success) return fail(firstIssue(id.error));
  const parsed = workoutSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const duplicate = await prisma.workout.findFirst({
    where: { name: parsed.data.name, id: { not: id.data } },
  });
  if (duplicate) return fail("Já existe um treino com esse nome");

  await prisma.workout.update({
    where: { id: id.data },
    data: {
      name: parsed.data.name,
      focus: parsed.data.focus,
      notes: parsed.data.notes ?? null,
    },
  });

  revalidateAll();
  return { ok: true, data: undefined };
}

export async function deleteWorkout(
  workoutIdInput: string,
): Promise<ActionResult> {
  const parsed = idSchema.safeParse(workoutIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  await prisma.workout.delete({ where: { id: parsed.data } });
  revalidateAll();
  return { ok: true, data: undefined };
}

/** Adiciona um exercício do catálogo — ou cria um novo — ao treino. */
export async function addExerciseToWorkout(input: {
  workoutId: string;
  exerciseId?: string;
  name?: string;
  muscleGroup?: string;
  loadType?: "TOTAL_KG" | "PER_SIDE_KG" | "DUMBBELL_KG" | "PLATES";
}): Promise<ActionResult<{ workoutExerciseId: string }>> {
  const parsed = newExerciseSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { workoutId, exerciseId, name, muscleGroup, loadType } = parsed.data;

  let resolvedExerciseId = exerciseId ?? null;

  if (!resolvedExerciseId) {
    if (!name || !muscleGroup) {
      return fail("Escolha um exercício ou informe nome e grupo muscular");
    }
    const existing = await prisma.exercise.findUnique({ where: { name } });
    resolvedExerciseId = existing
      ? existing.id
      : (
          await prisma.exercise.create({
            data: {
              name,
              muscleGroup,
              loadType: loadType ?? "TOTAL_KG",
            },
          })
        ).id;
  }

  const duplicate = await prisma.workoutExercise.findUnique({
    where: {
      workoutId_exerciseId: { workoutId, exerciseId: resolvedExerciseId },
    },
  });
  if (duplicate) return fail("Esse exercício já está neste treino");

  const last = await prisma.workoutExercise.findFirst({
    where: { workoutId },
    orderBy: { order: "desc" },
  });
  const defaultRule = await prisma.progressionRule.findFirst({
    where: { isDefault: true },
  });

  const workoutExercise = await prisma.workoutExercise.create({
    data: {
      workoutId,
      exerciseId: resolvedExerciseId,
      order: (last?.order ?? 0) + 1,
      config: {
        create: {
          sets: 3,
          minReps: 8,
          maxReps: 12,
          increment: 5,
          restSeconds: 90,
          progressionRuleId: defaultRule?.id ?? null,
        },
      },
    },
  });

  revalidateAll();
  return { ok: true, data: { workoutExerciseId: workoutExercise.id } };
}

export async function removeWorkoutExercise(
  workoutExerciseIdInput: string,
): Promise<ActionResult> {
  const parsed = idSchema.safeParse(workoutExerciseIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const record = await prisma.workoutExercise.findUnique({
    where: { id: parsed.data },
    include: { sessions: { select: { id: true } } },
  });
  if (!record) return fail("Exercício não encontrado");

  await prisma.workoutExercise.delete({ where: { id: parsed.data } });

  // Fecha a lacuna deixada na ordem de execução.
  const remaining = await prisma.workoutExercise.findMany({
    where: { workoutId: record.workoutId },
    orderBy: { order: "asc" },
  });
  await prisma.$transaction(
    remaining.map((item, index) =>
      prisma.workoutExercise.update({
        where: { id: item.id },
        data: { order: index + 1 },
      }),
    ),
  );

  revalidateAll();
  return { ok: true, data: undefined };
}

export async function moveWorkoutExercise(
  workoutExerciseIdInput: string,
  direction: "up" | "down",
): Promise<ActionResult> {
  const parsed = idSchema.safeParse(workoutExerciseIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const current = await prisma.workoutExercise.findUnique({
    where: { id: parsed.data },
  });
  if (!current) return fail("Exercício não encontrado");

  const neighbour = await prisma.workoutExercise.findFirst({
    where: {
      workoutId: current.workoutId,
      order: direction === "up" ? { lt: current.order } : { gt: current.order },
    },
    orderBy: { order: direction === "up" ? "desc" : "asc" },
  });
  if (!neighbour) return { ok: true, data: undefined };

  await prisma.$transaction([
    prisma.workoutExercise.update({
      where: { id: current.id },
      data: { order: neighbour.order },
    }),
    prisma.workoutExercise.update({
      where: { id: neighbour.id },
      data: { order: current.order },
    }),
  ]);

  revalidateAll();
  return { ok: true, data: undefined };
}

export async function updateExerciseConfig(
  input: ExerciseConfigInput,
): Promise<ActionResult> {
  const parsed = exerciseConfigSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const data = parsed.data;

  if (data.maxReps < data.minReps) {
    return fail("O topo da faixa precisa ser maior ou igual ao mínimo");
  }

  const workoutExercise = await prisma.workoutExercise.findUnique({
    where: { id: data.workoutExerciseId },
    include: { config: true },
  });
  if (!workoutExercise) return fail("Exercício não encontrado");

  const payload = {
    sets: data.sets,
    minReps: data.minReps,
    maxReps: data.maxReps,
    currentLoad: data.currentLoad,
    referenceLoad: data.referenceLoad,
    increment: data.increment,
    restSeconds: data.restSeconds,
    notes: data.notes ?? null,
    progressionRuleId: data.progressionRuleId ?? null,
  };

  await prisma.exerciseConfig.upsert({
    where: { workoutExerciseId: data.workoutExerciseId },
    update: payload,
    create: { ...payload, workoutExerciseId: data.workoutExerciseId },
  });

  revalidateAll();
  return { ok: true, data: undefined };
}

/** Aceita a carga recomendada, gravando-a como carga de trabalho. */
export async function applyRecommendedLoad(
  workoutExerciseIdInput: string,
): Promise<ActionResult<{ load: number | null }>> {
  const parsed = idSchema.safeParse(workoutExerciseIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const item = await getExerciseProgression(parsed.data);
  if (!item) return fail("Exercício não encontrado");

  const load = item.progression.recommendedLoad;
  if (load == null) return fail("Sem carga recomendada para aplicar");

  await prisma.exerciseConfig.upsert({
    where: { workoutExerciseId: parsed.data },
    update: { currentLoad: load },
    create: {
      workoutExerciseId: parsed.data,
      currentLoad: load,
      sets: item.config.sets,
      minReps: item.config.minReps,
      maxReps: item.config.maxReps,
      increment: item.config.increment,
      restSeconds: item.config.restSeconds,
    },
  });

  revalidateAll();
  return { ok: true, data: { load } };
}
