import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "../src/generated/prisma/client";
import type { LoadType } from "../src/generated/prisma/enums";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL não definida. Configure o .env antes do seed.");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});

type ExerciseSeed = {
  name: string;
  muscleGroup: string;
  loadType: LoadType;
};

type ConfigSeed = {
  exercise: string;
  sets: number;
  minReps: number;
  maxReps: number;
  currentLoad?: number | null;
  referenceLoad?: number | null;
  increment: number;
  restSeconds?: number;
  notes?: string;
};

type WorkoutSeed = {
  name: string;
  focus: string;
  order: number;
  exercises: ConfigSeed[];
};

/** Catálogo de exercícios: o tipo de carga vive aqui, no exercício. */
const EXERCISES: ExerciseSeed[] = [
  { name: "Remada cavalinho", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Remada baixa pegada triângulo", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Remada baixa", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Puxada fechada", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Puxada aberta", muscleGroup: "Costas", loadType: "TOTAL_KG" },
  { name: "Rosca direta no guiado", muscleGroup: "Bíceps", loadType: "TOTAL_KG" },
  { name: "Rosca Scott", muscleGroup: "Bíceps", loadType: "TOTAL_KG" },
  { name: "Rosca alternada com halter", muscleGroup: "Bíceps", loadType: "DUMBBELL_KG" },
  { name: "Supino inclinado com barra", muscleGroup: "Peito", loadType: "PER_SIDE_KG" },
  { name: "Supino reto com barra", muscleGroup: "Peito", loadType: "PER_SIDE_KG" },
  { name: "Cross", muscleGroup: "Peito", loadType: "TOTAL_KG" },
  { name: "Crucifixo reto com halter", muscleGroup: "Peito", loadType: "DUMBBELL_KG" },
  { name: "Tríceps testa", muscleGroup: "Tríceps", loadType: "TOTAL_KG" },
  { name: "Tríceps pulley", muscleGroup: "Tríceps", loadType: "TOTAL_KG" },
  { name: "Tríceps francês no Cross", muscleGroup: "Tríceps", loadType: "TOTAL_KG" },
  { name: "Agachamento livre", muscleGroup: "Quadríceps", loadType: "PER_SIDE_KG" },
  { name: "Leg press", muscleGroup: "Quadríceps", loadType: "TOTAL_KG" },
  { name: "Cadeira extensora", muscleGroup: "Quadríceps", loadType: "TOTAL_KG" },
  { name: "Cadeira flexora", muscleGroup: "Posterior", loadType: "TOTAL_KG" },
  { name: "Mesa flexora", muscleGroup: "Posterior", loadType: "TOTAL_KG" },
  { name: "Flexora vertical", muscleGroup: "Posterior", loadType: "TOTAL_KG" },
  { name: "Stiff", muscleGroup: "Posterior", loadType: "PER_SIDE_KG" },
  { name: "Panturrilha em pé na máquina", muscleGroup: "Panturrilha", loadType: "TOTAL_KG" },
  { name: "Desenvolvimento com barra", muscleGroup: "Ombros", loadType: "PER_SIDE_KG" },
  { name: "Elevação lateral com halter", muscleGroup: "Ombros", loadType: "DUMBBELL_KG" },
  { name: "Crucifixo invertido na máquina", muscleGroup: "Ombros", loadType: "PLATES" },
  { name: "Encolhimento com barra", muscleGroup: "Trapézio", loadType: "PER_SIDE_KG" },
];

const WORKOUTS: WorkoutSeed[] = [
  {
    name: "Treino A",
    focus: "Costas / Bíceps",
    order: 1,
    exercises: [
      { exercise: "Remada cavalinho", sets: 2, minReps: 6, maxReps: 10, currentLoad: 70, referenceLoad: 70, increment: 5 },
      { exercise: "Remada baixa pegada triângulo", sets: 2, minReps: 8, maxReps: 12, currentLoad: 70, referenceLoad: 70, increment: 5 },
      { exercise: "Puxada fechada", sets: 2, minReps: 8, maxReps: 12, currentLoad: 50, referenceLoad: 50, increment: 5 },
      { exercise: "Puxada aberta", sets: 2, minReps: 8, maxReps: 12, currentLoad: 60, referenceLoad: 60, increment: 5 },
      { exercise: "Rosca direta no guiado", sets: 3, minReps: 6, maxReps: 10, currentLoad: 40, referenceLoad: 40, increment: 5 },
      { exercise: "Rosca Scott", sets: 2, minReps: 8, maxReps: 12, currentLoad: 30, referenceLoad: 30, increment: 5 },
    ],
  },
  {
    name: "Treino B",
    focus: "Peito / Tríceps",
    order: 2,
    exercises: [
      { exercise: "Supino inclinado com barra", sets: 3, minReps: 6, maxReps: 10, currentLoad: 25, increment: 5, restSeconds: 120 },
      { exercise: "Supino reto com barra", sets: 3, minReps: 6, maxReps: 10, currentLoad: 25, referenceLoad: 30, increment: 5, restSeconds: 120 },
      { exercise: "Cross", sets: 2, minReps: 8, maxReps: 12, currentLoad: null, increment: 5, notes: "Carga inicial ainda a definir." },
      { exercise: "Crucifixo reto com halter", sets: 2, minReps: 12, maxReps: 17, currentLoad: 8, increment: 2 },
      { exercise: "Tríceps testa", sets: 3, minReps: 8, maxReps: 12, currentLoad: 40, increment: 5 },
      { exercise: "Tríceps pulley", sets: 3, minReps: 8, maxReps: 12, currentLoad: 50, increment: 5 },
    ],
  },
  {
    name: "Treino C",
    focus: "Quadríceps",
    order: 3,
    exercises: [
      { exercise: "Agachamento livre", sets: 3, minReps: 6, maxReps: 10, currentLoad: 35, increment: 5, restSeconds: 180 },
      { exercise: "Leg press", sets: 3, minReps: 8, maxReps: 12, currentLoad: 170, increment: 10, restSeconds: 120 },
      { exercise: "Cadeira extensora", sets: 2, minReps: 8, maxReps: 12, currentLoad: 70, increment: 5 },
      { exercise: "Cadeira flexora", sets: 3, minReps: 8, maxReps: 12, currentLoad: null, increment: 5, notes: "2 a 3 séries. Carga ainda a cadastrar." },
      { exercise: "Panturrilha em pé na máquina", sets: 4, minReps: 10, maxReps: 15, currentLoad: null, increment: 5, restSeconds: 60, notes: "Carga ainda a cadastrar." },
    ],
  },
  {
    name: "Treino D",
    focus: "Ombros / Trapézio",
    order: 4,
    exercises: [
      { exercise: "Desenvolvimento com barra", sets: 3, minReps: 6, maxReps: 10, currentLoad: 16, referenceLoad: 17, increment: 2, restSeconds: 120 },
      { exercise: "Elevação lateral com halter", sets: 3, minReps: 8, maxReps: 12, currentLoad: 10, referenceLoad: 14, increment: 2 },
      { exercise: "Crucifixo invertido na máquina", sets: 3, minReps: 10, maxReps: 15, currentLoad: 6, increment: 1 },
      { exercise: "Encolhimento com barra", sets: 3, minReps: 8, maxReps: 12, currentLoad: 25, referenceLoad: 30, increment: 5 },
    ],
  },
  {
    name: "Treino E",
    focus: "Posterior",
    order: 5,
    exercises: [
      { exercise: "Stiff", sets: 3, minReps: 6, maxReps: 10, currentLoad: null, increment: 5, restSeconds: 120 },
      { exercise: "Mesa flexora", sets: 3, minReps: 8, maxReps: 12, currentLoad: null, increment: 5 },
      { exercise: "Flexora vertical", sets: 2, minReps: 12, maxReps: 17, currentLoad: null, increment: 5 },
      { exercise: "Leg press", sets: 3, minReps: 8, maxReps: 12, currentLoad: 170, increment: 10, restSeconds: 120 },
      { exercise: "Panturrilha em pé na máquina", sets: 4, minReps: 8, maxReps: 12, currentLoad: null, increment: 5, restSeconds: 60 },
    ],
  },
  {
    name: "Treino F",
    focus: "Upper complementar",
    order: 6,
    exercises: [
      { exercise: "Remada baixa", sets: 2, minReps: 6, maxReps: 10, currentLoad: null, increment: 5 },
      { exercise: "Desenvolvimento com barra", sets: 2, minReps: 8, maxReps: 10, currentLoad: 16, referenceLoad: 17, increment: 2 },
      { exercise: "Rosca alternada com halter", sets: 2, minReps: 6, maxReps: 10, currentLoad: null, increment: 2 },
      { exercise: "Tríceps francês no Cross", sets: 2, minReps: 12, maxReps: 17, currentLoad: null, increment: 5 },
      { exercise: "Supino inclinado com barra", sets: 2, minReps: 6, maxReps: 10, currentLoad: 25, increment: 5 },
    ],
  },
];

/**
 * Histórico inicial: apenas os resultados que já existem de verdade.
 * É o que faz o app abrir já recomendando carga em vez de pedir dados.
 */
const HISTORY: {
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
  const defaultRule = await prisma.progressionRule.upsert({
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

  console.log("→ Exercícios");
  const exerciseByName = new Map<string, string>();
  for (const exercise of EXERCISES) {
    const record = await prisma.exercise.upsert({
      where: { name: exercise.name },
      update: { muscleGroup: exercise.muscleGroup, loadType: exercise.loadType },
      create: exercise,
    });
    exerciseByName.set(exercise.name, record.id);
  }

  console.log("→ Treinos e configurações");
  const workoutExerciseIds = new Map<string, string>();
  for (const workout of WORKOUTS) {
    const workoutRecord = await prisma.workout.upsert({
      where: { name: workout.name },
      update: { focus: workout.focus, order: workout.order },
      create: { name: workout.name, focus: workout.focus, order: workout.order },
    });

    for (const [index, item] of workout.exercises.entries()) {
      const exerciseId = exerciseByName.get(item.exercise);
      if (!exerciseId) throw new Error(`Exercício não cadastrado: ${item.exercise}`);

      const workoutExercise = await prisma.workoutExercise.upsert({
        where: {
          workoutId_exerciseId: { workoutId: workoutRecord.id, exerciseId },
        },
        update: { order: index + 1 },
        create: { workoutId: workoutRecord.id, exerciseId, order: index + 1 },
      });

      const config = {
        sets: item.sets,
        minReps: item.minReps,
        maxReps: item.maxReps,
        currentLoad: item.currentLoad ?? null,
        referenceLoad: item.referenceLoad ?? null,
        increment: item.increment,
        restSeconds: item.restSeconds ?? 90,
        notes: item.notes ?? null,
        progressionRuleId: defaultRule.id,
      };

      await prisma.exerciseConfig.upsert({
        where: { workoutExerciseId: workoutExercise.id },
        update: config,
        create: { ...config, workoutExerciseId: workoutExercise.id },
      });

      workoutExerciseIds.set(`${workout.name}::${item.exercise}`, workoutExercise.id);
    }
  }

  const existingSessions = await prisma.workoutSession.count();
  if (existingSessions > 0) {
    console.log("→ Histórico já existe, mantido intacto.");
  } else {
    console.log("→ Histórico inicial");
    for (const entry of HISTORY) {
      const workout = await prisma.workout.findUniqueOrThrow({
        where: { name: entry.workout },
      });
      const date = daysAgo(entry.daysAgo);

      await prisma.workoutSession.create({
        data: {
          workoutId: workout.id,
          date,
          status: "COMPLETED",
          completedAt: date,
          notes: "Registro importado do histórico em papel.",
          exercises: {
            create: entry.entries.map((item, index) => {
              const workoutExerciseId = workoutExerciseIds.get(
                `${entry.workout}::${item.exercise}`,
              );
              if (!workoutExerciseId) {
                throw new Error(
                  `Configuração ausente: ${entry.workout} / ${item.exercise}`,
                );
              }
              return {
                workoutExerciseId,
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

  const [workouts, exercises, sessions] = await Promise.all([
    prisma.workout.count(),
    prisma.exercise.count(),
    prisma.workoutSession.count(),
  ]);
  console.log(
    `✔ Seed concluído: ${workouts} treinos, ${exercises} exercícios, ${sessions} sessões.`,
  );
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
