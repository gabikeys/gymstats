"use server";

import { revalidatePath } from "next/cache";

import { workingLoadOf, type ProgressionResult } from "@/domain/progression";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";
import { getExerciseProgression } from "@/server/queries/exercises";

import {
  fail,
  firstIssue,
  idSchema,
  saveExerciseSessionSchema,
  type ActionResult,
  type SaveExerciseSessionInput,
} from "./schemas";

function revalidateAll() {
  revalidatePath("/", "layout");
}

/**
 * Começa (ou retoma) uma sessão de treino.
 * Só existe uma sessão em andamento por vez — é assim que se treina.
 */
export async function startSession(
  workoutIdInput: string,
): Promise<ActionResult<{ sessionId: string }>> {
  const user = await requireUser();
  const parsed = idSchema.safeParse(workoutIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const workoutId = parsed.data;

  const workout = await prisma.workout.findFirst({
    where: { id: workoutId, userId: user.id },
  });
  if (!workout) return fail("Treino não encontrado");

  const active = await prisma.workoutSession.findFirst({
    where: { userId: user.id, status: "IN_PROGRESS" },
    orderBy: { date: "desc" },
    include: { exercises: { select: { id: true } } },
  });

  if (active) {
    if (active.workoutId === workoutId) {
      return { ok: true, data: { sessionId: active.id } };
    }
    if (active.exercises.length === 0) {
      // Sessão vazia de outro treino: descarta sem cerimônia.
      await prisma.workoutSession.delete({ where: { id: active.id } });
    } else {
      return fail(
        "Existe um treino em andamento. Finalize-o antes de começar outro.",
      );
    }
  }

  const session = await prisma.workoutSession.create({
    data: { userId: user.id, workoutId, status: "IN_PROGRESS" },
  });

  revalidateAll();
  return { ok: true, data: { sessionId: session.id } };
}

/**
 * Salva um exercício da sessão, recalcula a progressão e devolve o veredito.
 * A carga de trabalho configurada passa a ser a que foi realmente usada.
 */
export async function saveExerciseSession(
  input: SaveExerciseSessionInput,
): Promise<ActionResult<{ progression: ProgressionResult }>> {
  const user = await requireUser();
  const parsed = saveExerciseSessionSchema.safeParse(input);
  if (!parsed.success) return fail(firstIssue(parsed.error));
  const { workoutSessionId, workoutExerciseId, workingSets, warmupSets, notes } =
    parsed.data;

  const [session, workoutExercise] = await Promise.all([
    prisma.workoutSession.findFirst({
      where: { id: workoutSessionId, userId: user.id },
    }),
    prisma.workoutExercise.findFirst({
      where: { id: workoutExerciseId, workout: { userId: user.id } },
      include: { config: true },
    }),
  ]);

  if (!session) return fail("Sessão não encontrada");
  if (!workoutExercise) return fail("Exercício não encontrado neste treino");
  if (workoutExercise.workoutId !== session.workoutId) {
    return fail("Este exercício não pertence ao treino da sessão");
  }

  const workingLoad = workingLoadOf(workingSets);
  const order = workoutExercise.order;
  const now = new Date();

  await prisma.$transaction(async (tx) => {
    const exerciseSession = await tx.exerciseSession.upsert({
      where: {
        workoutSessionId_workoutExerciseId: {
          workoutSessionId,
          workoutExerciseId,
        },
      },
      update: { workingLoad, notes: notes ?? null, completedAt: now, order },
      create: {
        workoutSessionId,
        workoutExerciseId,
        order,
        workingLoad,
        notes: notes ?? null,
        completedAt: now,
      },
    });

    // Regravar as séries mantém o registro consistente ao corrigir um erro.
    await tx.exerciseSet.deleteMany({
      where: { exerciseSessionId: exerciseSession.id },
    });

    await tx.exerciseSet.createMany({
      data: [
        ...warmupSets.map((set, index) => ({
          exerciseSessionId: exerciseSession.id,
          index: index + 1,
          kind: "WARMUP" as const,
          load: set.load,
          reps: set.reps,
          rir: null,
        })),
        ...workingSets.map((set, index) => ({
          exerciseSessionId: exerciseSession.id,
          index: index + 1,
          kind: "WORKING" as const,
          load: set.load,
          reps: set.reps,
          rir: set.rir ?? null,
        })),
      ],
    });

    if (workoutExercise.config && workingLoad != null) {
      const reference = workoutExercise.config.referenceLoad;
      await tx.exerciseConfig.update({
        where: { id: workoutExercise.config.id },
        data: {
          currentLoad: workingLoad,
          referenceLoad:
            reference == null || workingLoad > reference
              ? workingLoad
              : reference,
        },
      });
    }
  });

  // Com a sessão já gravada, a análise enxerga o treino de hoje como o último.
  const updated = await getExerciseProgression(workoutExerciseId);
  if (updated) {
    await prisma.exerciseSession.update({
      where: {
        workoutSessionId_workoutExerciseId: {
          workoutSessionId,
          workoutExerciseId,
        },
      },
      data: {
        status: updated.progression.status,
        recommendedLoad: updated.progression.recommendedLoad,
      },
    });
  }

  revalidateAll();
  return {
    ok: true,
    data: {
      progression:
        updated?.progression ??
        ({
          status: "MAINTAIN",
          title: "Manter carga",
          message: "Série registrada.",
          recommendedLoad: workingLoad,
          loadChanged: false,
          repTargets: [],
          setsAtMax: 0,
          setsBelowMin: 0,
          isNewLoad: false,
          hasHistory: true,
        } satisfies ProgressionResult),
    },
  };
}

export async function finishSession(
  sessionIdInput: string,
): Promise<ActionResult<{ sessionId: string }>> {
  const user = await requireUser();
  const parsed = idSchema.safeParse(sessionIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const session = await prisma.workoutSession.findFirst({
    where: { id: parsed.data, userId: user.id },
    include: { exercises: { select: { id: true } } },
  });
  if (!session) return fail("Sessão não encontrada");
  if (session.exercises.length === 0) {
    return fail("Registre ao menos um exercício antes de finalizar");
  }

  await prisma.workoutSession.update({
    where: { id: session.id },
    data: { status: "COMPLETED", completedAt: new Date() },
  });

  revalidateAll();
  return { ok: true, data: { sessionId: session.id } };
}

export async function deleteSession(
  sessionIdInput: string,
): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = idSchema.safeParse(sessionIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const removed = await prisma.workoutSession.deleteMany({
    where: { id: parsed.data, userId: user.id },
  });
  if (removed.count === 0) return fail("Sessão não encontrada");

  revalidateAll();
  return { ok: true, data: undefined };
}

/** Remove o registro de um exercício dentro da sessão (corrigir engano). */
export async function deleteExerciseSession(
  exerciseSessionIdInput: string,
): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = idSchema.safeParse(exerciseSessionIdInput);
  if (!parsed.success) return fail(firstIssue(parsed.error));

  const removed = await prisma.exerciseSession.deleteMany({
    where: { id: parsed.data, workoutSession: { userId: user.id } },
  });
  if (removed.count === 0) return fail("Registro não encontrado");

  revalidateAll();
  return { ok: true, data: undefined };
}
