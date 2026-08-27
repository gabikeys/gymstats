import "server-only";

import type { LoadType, ProgressionStatus } from "@/domain/types";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";

import { getAllProgressions, type ExerciseProgression } from "./exercises";

/** Segunda-feira 00:00 da semana corrente. */
export function startOfWeek(reference = new Date()): Date {
  const date = new Date(reference);
  const weekday = (date.getDay() + 6) % 7; // 0 = segunda
  date.setDate(date.getDate() - weekday);
  date.setHours(0, 0, 0, 0);
  return date;
}

export function startOfToday(reference = new Date()): Date {
  const date = new Date(reference);
  date.setHours(0, 0, 0, 0);
  return date;
}

/** Próximo treino da rotação: o seguinte ao último treino concluído. */
export async function getSuggestedWorkout() {
  const user = await requireUser();
  const workouts = await prisma.workout.findMany({
    where: { userId: user.id, active: true },
    orderBy: { order: "asc" },
    select: { id: true, name: true, focus: true, order: true },
  });
  if (workouts.length === 0) return null;

  const lastSession = await prisma.workoutSession.findFirst({
    where: { userId: user.id, status: "COMPLETED" },
    orderBy: { date: "desc" },
    select: { workoutId: true },
  });
  if (!lastSession) return workouts[0];

  const lastIndex = workouts.findIndex(
    (workout) => workout.id === lastSession.workoutId,
  );
  if (lastIndex < 0) return workouts[0];
  return workouts[(lastIndex + 1) % workouts.length];
}

export interface WeekStats {
  sessions: number;
  workingSets: number;
  reps: number;
  volume: number;
}

export async function getWeekStats(): Promise<WeekStats> {
  const user = await requireUser();
  const sessions = await prisma.workoutSession.findMany({
    where: { userId: user.id, date: { gte: startOfWeek() } },
    include: {
      exercises: {
        include: {
          sets: true,
          workoutExercise: {
            include: { exercise: { select: { loadType: true } } },
          },
        },
      },
    },
  });

  let workingSets = 0;
  let reps = 0;
  let volume = 0;

  for (const session of sessions) {
    for (const exercise of session.exercises) {
      const loadType = exercise.workoutExercise.exercise.loadType;
      for (const set of exercise.sets) {
        if (set.kind !== "WORKING") continue;
        workingSets += 1;
        reps += set.reps;
        if (loadType === "PLATES") continue;
        const factor =
          loadType === "PER_SIDE_KG" || loadType === "DUMBBELL_KG" ? 2 : 1;
        volume += set.load * factor * set.reps;
      }
    }
  }

  return { sessions: sessions.length, workingSets, reps, volume };
}

export interface MoverItem {
  workoutExerciseId: string;
  name: string;
  workoutName: string;
  loadType: LoadType;
  status: ProgressionStatus;
  from: number | null;
  to: number | null;
  detail: string;
}

export interface DashboardData {
  readyToIncrease: MoverItem[];
  increasedLoad: MoverItem[];
  increasedReps: MoverItem[];
  stagnant: MoverItem[];
  needsSetup: { workoutExerciseId: string; name: string; workoutName: string }[];
  progressions: ExerciseProgression[];
}

/** Quantas sessões seguidas o exercício ficou na mesma carga sem ganhar reps. */
function stagnationLength(item: ExerciseProgression): number {
  const history = item.history;
  if (history.length < 2) return 0;
  const load = history[0].load;
  let count = 1;
  let bestReps = history[0].reps.reduce((sum, value) => sum + value, 0);
  for (let i = 1; i < history.length; i += 1) {
    if (history[i].load !== load) break;
    const total = history[i].reps.reduce((sum, value) => sum + value, 0);
    if (total >= bestReps) {
      // A sessão mais antiga era igual ou melhor: não houve ganho desde então.
      bestReps = Math.max(bestReps, total);
      count += 1;
    } else {
      break;
    }
  }
  return count;
}

export async function getDashboardData(): Promise<DashboardData> {
  const progressions = await getAllProgressions();

  const readyToIncrease: MoverItem[] = [];
  const increasedLoad: MoverItem[] = [];
  const increasedReps: MoverItem[] = [];
  const stagnant: MoverItem[] = [];
  const needsSetup: DashboardData["needsSetup"] = [];

  for (const item of progressions) {
    const base = {
      workoutExerciseId: item.workoutExerciseId,
      name: item.exercise.name,
      workoutName: item.workout.name,
      loadType: item.exercise.loadType,
      status: item.progression.status,
    };

    if (item.config.currentLoad == null && item.history.length === 0) {
      needsSetup.push({
        workoutExerciseId: item.workoutExerciseId,
        name: item.exercise.name,
        workoutName: item.workout.name,
      });
      continue;
    }

    if (item.progression.status === "INCREASE") {
      readyToIncrease.push({
        ...base,
        from: item.last?.load ?? null,
        to: item.progression.recommendedLoad,
        detail: `${item.last?.reps.join("/") ?? ""} → subir carga`,
      });
    }

    const [last, previous] = item.history;
    if (last && previous) {
      const lastReps = last.reps.reduce((sum, value) => sum + value, 0);
      const previousReps = previous.reps.reduce((sum, value) => sum + value, 0);

      if (last.load > previous.load) {
        increasedLoad.push({
          ...base,
          from: previous.load,
          to: last.load,
          detail: `${previous.reps.join("/")} → ${last.reps.join("/")}`,
        });
      } else if (last.load === previous.load && lastReps > previousReps) {
        increasedReps.push({
          ...base,
          from: previousReps,
          to: lastReps,
          detail: `${previous.reps.join("/")} → ${last.reps.join("/")}`,
        });
      }
    }

    if (item.progression.status !== "INCREASE" && stagnationLength(item) >= 3) {
      stagnant.push({
        ...base,
        from: last?.load ?? null,
        to: last?.load ?? null,
        detail: `${stagnationLength(item)} sessões sem ganho`,
      });
    }
  }

  return {
    readyToIncrease,
    increasedLoad,
    increasedReps,
    stagnant,
    needsSetup,
    progressions,
  };
}

/** Sessão concluída hoje, se existir. */
export async function getTodaySession() {
  const user = await requireUser();
  return prisma.workoutSession.findFirst({
    where: { userId: user.id, date: { gte: startOfToday() } },
    orderBy: { date: "desc" },
    include: { workout: true },
  });
}
