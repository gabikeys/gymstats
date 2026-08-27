"use server";

import { revalidatePath } from "next/cache";

import { requireUser } from "@/server/auth";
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
  const user = await requireUser();
  const parsed = workoutSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const duplicate = await prisma.workout.findFirst({
    where: { userId: user.id, name: parsed.data.name },
  });
  if (duplicate) return fail("Já existe um treino com esse nome");

  const last = await prisma.workout.findFirst({
    where: { userId: user.id },
    orderBy: { order: "desc" },
  });
  const workout = await prisma.workout.create({
    data: {
      userId: user.id,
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
  const user = await requireUser();
  const id = idSchema.safeParse(input.workoutId);
  if (!id.success) return fail(firstIssue(id.error));
  const parsed = workoutSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const owned = await prisma.workout.findFirst({
    where: { id: id.data, userId: user.id },
    select: { id: true },
  });
  if (!owned) return fail("Treino não encontrado");

  const duplicate = await prisma.workout.findFirst({
    where: { userId: user.id, name: parsed.data.name, id: { not: id.data } },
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
  const user = await requireUser();
  const parsed = idSchema.safeParse(workoutIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const removed = await prisma.workout.deleteMany({
    where: { id: parsed.data, userId: user.id },
  });
  if (removed.count === 0) return fail("Treino não encontrado");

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
  const user = await requireUser();
  const parsed = newExerciseSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { workoutId, exerciseId, name, muscleGroup, loadType } = parsed.data;

  const workout = await prisma.workout.findFirst({
    where: { id: workoutId, userId: user.id },
    select: { id: true },
  });
  if (!workout) return fail("Treino não encontrado");

  let resolvedExerciseId: string | null = null;

  if (exerciseId) {
    const owned = await prisma.exercise.findFirst({
      where: { id: exerciseId, userId: user.id },
      select: { id: true },
    });
    if (!owned) return fail("Exercício não encontrado no seu catálogo");
    resolvedExerciseId = owned.id;
  } else {
    if (!name || !muscleGroup) {
      return fail("Escolha um exercício ou informe nome e grupo muscular");
    }
    const existing = await prisma.exercise.findUnique({
      where: { userId_name: { userId: user.id, name } },
    });
    resolvedExerciseId = existing
      ? existing.id
      : (
          await prisma.exercise.create({
            data: {
              userId: user.id,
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
  const user = await requireUser();
  const parsed = idSchema.safeParse(workoutExerciseIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const record = await prisma.workoutExercise.findFirst({
    where: { id: parsed.data, workout: { userId: user.id } },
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
  const user = await requireUser();
  const parsed = idSchema.safeParse(workoutExerciseIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const current = await prisma.workoutExercise.findFirst({
    where: { id: parsed.data, workout: { userId: user.id } },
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

  const user = await requireUser();
  const workoutExercise = await prisma.workoutExercise.findFirst({
    where: { id: data.workoutExerciseId, workout: { userId: user.id } },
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
