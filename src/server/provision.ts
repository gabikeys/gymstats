import {
  TEMPLATE_WORKOUTS,
  templateExercisesInUse,
} from "@/domain/template";
import type { PrismaClient } from "@/generated/prisma/client";

type ProvisionDb = Pick<
  PrismaClient,
  "exercise" | "workout" | "progressionRule"
>;

/**
 * Monta os treinos iniciais de uma conta nova a partir do modelo A–F.
 *
 * As cargas ficam em branco de propósito: o app já abre útil, com a estrutura
 * pronta, e a pessoa preenche o peso na primeira série que fizer.
 *
 * Idempotente: rodar de novo não duplica nada. Escreve em poucas idas ao
 * banco — importante porque o Postgres é remoto e cada round trip custa.
 */
export async function provisionUserWorkouts(
  db: ProvisionDb,
  userId: string,
): Promise<void> {
  const template = templateExercisesInUse();

  const existing = await db.exercise.findMany({
    where: { userId, name: { in: template.map((item) => item.name) } },
    select: { id: true, name: true },
  });
  const exerciseIds = new Map(existing.map((item) => [item.name, item.id]));

  const missing = template.filter((item) => !exerciseIds.has(item.name));
  if (missing.length > 0) {
    const created = await db.exercise.createManyAndReturn({
      data: missing.map((item) => ({
        userId,
        name: item.name,
        muscleGroup: item.muscleGroup,
        loadType: item.loadType,
      })),
      select: { id: true, name: true },
    });
    for (const item of created) exerciseIds.set(item.name, item.id);
  }

  const [defaultRule, existingWorkouts] = await Promise.all([
    db.progressionRule.findFirst({
      where: { isDefault: true },
      select: { id: true },
    }),
    db.workout.findMany({ where: { userId }, select: { name: true } }),
  ]);
  const alreadyThere = new Set(existingWorkouts.map((item) => item.name));

  for (const workout of TEMPLATE_WORKOUTS) {
    if (alreadyThere.has(workout.name)) continue;

    await db.workout.create({
      data: {
        userId,
        name: workout.name,
        focus: workout.focus,
        order: workout.order,
        exercises: {
          create: workout.exercises.map((item, index) => {
            const exerciseId = exerciseIds.get(item.exercise);
            if (!exerciseId) {
              throw new Error(`Exercício fora do catálogo: ${item.exercise}`);
            }
            return {
              exerciseId,
              order: index + 1,
              config: {
                create: {
                  sets: item.sets,
                  minReps: item.minReps,
                  maxReps: item.maxReps,
                  increment: item.increment,
                  restSeconds: item.restSeconds ?? 90,
                  notes: item.notes ?? null,
                  progressionRuleId: defaultRule?.id ?? null,
                },
              },
            };
          }),
        },
      },
    });
  }
}
