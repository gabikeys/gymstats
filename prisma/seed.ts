import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/server/password";
import { provisionUserWorkouts } from "../src/server/provision";

/**
 * SEED
 * ------------------------------------------------------------------
 * 1. Regras de progressão (globais, compartilhadas por todos).
 * 2. A conta dona do app, vinda de variáveis de ambiente — o e-mail e a
 *    senha NUNCA ficam no código, porque este repositório é público.
 * 3. Os treinos A–F do modelo, com as cargas pessoais do dono por cima.
 *
 * É idempotente: rodar de novo não duplica nem sobrescreve histórico.
 */

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL não definida. Configure o .env antes do seed.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

const OWNER_EMAIL = process.env.SEED_OWNER_EMAIL ?? "dono@gymstats.local";
const OWNER_PASSWORD = process.env.SEED_OWNER_PASSWORD ?? "gymstats123";
const OWNER_NAME = process.env.SEED_OWNER_NAME ?? "Dono";

/** As cargas pessoais do dono, aplicadas sobre o modelo. */
const OWNER_LOADS: Record<
  string,
  Record<string, { currentLoad?: number; referenceLoad?: number; notes?: string }>
> = {
  "Treino A": {
    "Remada cavalinho": { currentLoad: 70, referenceLoad: 70 },
    "Remada baixa pegada triângulo": { currentLoad: 70, referenceLoad: 70 },
    "Puxada fechada": { currentLoad: 50, referenceLoad: 50 },
    "Puxada aberta": { currentLoad: 60, referenceLoad: 60 },
    "Rosca direta no guiado": { currentLoad: 40, referenceLoad: 40 },
    "Rosca Scott": { currentLoad: 30, referenceLoad: 30 },
  },
  "Treino B": {
    "Supino inclinado com barra": { currentLoad: 25 },
    "Supino reto com barra": { currentLoad: 25, referenceLoad: 30 },
    Cross: { notes: "Carga inicial ainda a definir." },
    "Crucifixo reto com halter": { currentLoad: 8 },
    "Tríceps testa": { currentLoad: 40 },
    "Tríceps pulley": { currentLoad: 50 },
  },
  "Treino C": {
    "Agachamento livre": { currentLoad: 35 },
    "Leg press": { currentLoad: 170 },
    "Cadeira extensora": { currentLoad: 70 },
  },
  "Treino D": {
    "Desenvolvimento com barra": { currentLoad: 16, referenceLoad: 17 },
    "Elevação lateral com halter": { currentLoad: 10, referenceLoad: 14 },
    "Crucifixo invertido na máquina": { currentLoad: 6 },
    "Encolhimento com barra": { currentLoad: 25, referenceLoad: 30 },
  },
  "Treino E": {
    "Leg press": { currentLoad: 170 },
  },
  "Treino F": {
    "Desenvolvimento com barra": { currentLoad: 16, referenceLoad: 17 },
    "Supino inclinado com barra": { currentLoad: 25 },
  },
};

/** Histórico real do dono, o que faz o app já abrir recomendando carga. */
const OWNER_HISTORY: {
  workout: string;
  daysAgo: number;
  entries: { exercise: string; load: number; reps: number[] }[];
}[] = [
  {
    workout: "Treino D",
    daysAgo: 8,
    entries: [
      { exercise: "Desenvolvimento com barra", load: 14, reps: [11, 10, 10] },
    ],
  },
  {
    workout: "Treino B",
    daysAgo: 6,
    entries: [
      { exercise: "Crucifixo reto com halter", load: 8, reps: [12, 12, 12] },
    ],
  },
  {
    workout: "Treino C",
    daysAgo: 4,
    entries: [
      { exercise: "Agachamento livre", load: 35, reps: [8, 7, 8] },
      { exercise: "Leg press", load: 170, reps: [12, 12, 12] },
      { exercise: "Cadeira extensora", load: 70, reps: [9, 9] },
    ],
  },
  {
    workout: "Treino D",
    daysAgo: 1,
    entries: [
      { exercise: "Desenvolvimento com barra", load: 16, reps: [6, 6, 5] },
      { exercise: "Elevação lateral com halter", load: 10, reps: [10, 10, 10] },
      { exercise: "Crucifixo invertido na máquina", load: 6, reps: [12, 12, 12] },
      { exercise: "Encolhimento com barra", load: 25, reps: [8, 8, 8] },
    ],
  },
];

function daysAgo(days: number): Date {
  const date = new Date();
  date.setDate(date.getDate() - days);
  date.setHours(19, 0, 0, 0);
  return date;
}

async function main() {
  console.log("→ Regras de progressão");
  await prisma.progressionRule.upsert({
    where: { name: "Progressão dupla (padrão)" },
    update: {},
    create: {
      name: "Progressão dupla (padrão)",
      description:
        "Só aumenta a carga quando todas as séries válidas atingem o topo da faixa. Nenhuma série pode ficar abaixo do mínimo.",
      isDefault: true,
      setsAtMaxRequired: null,
      failuresAllowed: 0,
      reviewsBeforeDeload: 2,
      deloadPercent: 0.1,
    },
  });

  await prisma.progressionRule.upsert({
    where: { name: "Progressão dupla tolerante" },
    update: {},
    create: {
      name: "Progressão dupla tolerante",
      description:
        "Aceita uma série abaixo do mínimo antes de marcar 🔴. Útil em exercícios de isolamento com muita fadiga acumulada.",
      isDefault: false,
      setsAtMaxRequired: null,
      failuresAllowed: 1,
      reviewsBeforeDeload: 2,
      deloadPercent: 0.1,
    },
  });

  console.log(`→ Conta dona (${OWNER_EMAIL})`);
  const existingOwner = await prisma.user.findUnique({
    where: { email: OWNER_EMAIL },
  });

  const owner = existingOwner
    ? await prisma.user.update({
        where: { id: existingOwner.id },
        data: { isOwner: true },
      })
    : await prisma.user.create({
        data: {
          email: OWNER_EMAIL,
          name: OWNER_NAME,
          passwordHash: await hashPassword(OWNER_PASSWORD),
          isOwner: true,
        },
      });

  if (!existingOwner && !process.env.SEED_OWNER_PASSWORD) {
    console.log(
      "  ⚠ SEED_OWNER_PASSWORD não definida. Senha provisória: gymstats123",
    );
  }

  console.log("→ Treinos do modelo A–F");
  await provisionUserWorkouts(prisma, owner.id);

  console.log("→ Cargas pessoais do dono");
  for (const [workoutName, exercises] of Object.entries(OWNER_LOADS)) {
    const workout = await prisma.workout.findUnique({
      where: { userId_name: { userId: owner.id, name: workoutName } },
      include: { exercises: { include: { exercise: true, config: true } } },
    });
    if (!workout) continue;

    for (const [exerciseName, values] of Object.entries(exercises)) {
      const item = workout.exercises.find(
        (entry) => entry.exercise.name === exerciseName,
      );
      if (!item?.config) continue;

      await prisma.exerciseConfig.update({
        where: { id: item.config.id },
        data: {
          currentLoad: values.currentLoad ?? item.config.currentLoad,
          referenceLoad: values.referenceLoad ?? item.config.referenceLoad,
          notes: values.notes ?? item.config.notes,
        },
      });
    }
  }

  const existingSessions = await prisma.workoutSession.count({
    where: { userId: owner.id },
  });

  if (existingSessions > 0) {
    console.log("→ Histórico já existe, mantido intacto.");
  } else {
    console.log("→ Histórico inicial");
    for (const entry of OWNER_HISTORY) {
      const workout = await prisma.workout.findUnique({
        where: { userId_name: { userId: owner.id, name: entry.workout } },
        include: { exercises: { include: { exercise: true } } },
      });
      if (!workout) continue;

      const date = daysAgo(entry.daysAgo);

      await prisma.workoutSession.create({
        data: {
          userId: owner.id,
          workoutId: workout.id,
          date,
          status: "COMPLETED",
          completedAt: date,
          notes: "Registro importado do histórico em papel.",
          exercises: {
            create: entry.entries.map((item, index) => {
              const workoutExercise = workout.exercises.find(
                (candidate) => candidate.exercise.name === item.exercise,
              );
              if (!workoutExercise) {
                throw new Error(
                  `Configuração ausente: ${entry.workout} / ${item.exercise}`,
                );
              }
              return {
                workoutExerciseId: workoutExercise.id,
                order: index + 1,
                workingLoad: item.load,
                completedAt: date,
                sets: {
                  create: item.reps.map((reps, setIndex) => ({
                    index: setIndex + 1,
                    kind: "WORKING" as const,
                    load: item.load,
                    reps,
                  })),
                },
              };
            }),
          },
        },
      });
    }
  }

  const [users, workouts, exercises, sessions] = await Promise.all([
    prisma.user.count(),
    prisma.workout.count({ where: { userId: owner.id } }),
    prisma.exercise.count({ where: { userId: owner.id } }),
    prisma.workoutSession.count({ where: { userId: owner.id } }),
  ]);
  console.log(
    `✔ Seed concluído: ${users} usuário(s), ${workouts} treinos, ${exercises} exercícios, ${sessions} sessões.`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
