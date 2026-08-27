import "server-only";

import type { LoadType } from "@/domain/types";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";

export interface WorkoutListItem {
  id: string;
  name: string;
  focus: string;
  order: number;
  exerciseCount: number;
  totalSets: number;
  lastDoneAt: Date | null;
}

export async function getWorkouts(): Promise<WorkoutListItem[]> {
  const user = await requireUser();
  const workouts = await prisma.workout.findMany({
    where: { userId: user.id, active: true },
    orderBy: { order: "asc" },
    include: {
      exercises: { include: { config: { select: { sets: true } } } },
      sessions: {
        where: { status: "COMPLETED" },
        orderBy: { date: "desc" },
        take: 1,
        select: { date: true },
      },
    },
  });

  return workouts.map((workout) => ({
    id: workout.id,
    name: workout.name,
    focus: workout.focus,
    order: workout.order,
    exerciseCount: workout.exercises.length,
    totalSets: workout.exercises.reduce(
      (total, item) => total + (item.config?.sets ?? 0),
      0,
    ),
    lastDoneAt: workout.sessions[0]?.date ?? null,
  }));
}

export interface WorkoutEditorItem {
  workoutExerciseId: string;
  order: number;
  exercise: {
    id: string;
    name: string;
    muscleGroup: string;
    loadType: LoadType;
  };
  config: {
    sets: number;
    minReps: number;
    maxReps: number;
    currentLoad: number | null;
    referenceLoad: number | null;
    increment: number;
    restSeconds: number;
    notes: string | null;
    progressionRuleId: string | null;
  };
}

export interface WorkoutEditor {
  id: string;
  name: string;
  focus: string;
  notes: string | null;
  items: WorkoutEditorItem[];
}

export async function getWorkoutEditor(
  workoutId: string,
): Promise<WorkoutEditor | null> {
  const user = await requireUser();
  const workout = await prisma.workout.findFirst({
    where: { id: workoutId, userId: user.id },
    include: {
      exercises: {
        orderBy: { order: "asc" },
        include: { exercise: true, config: true },
      },
    },
  });
  if (!workout) return null;

  return {
    id: workout.id,
    name: workout.name,
    focus: workout.focus,
    notes: workout.notes,
    items: workout.exercises.map((item) => ({
      workoutExerciseId: item.id,
      order: item.order,
      exercise: {
        id: item.exercise.id,
        name: item.exercise.name,
        muscleGroup: item.exercise.muscleGroup,
        loadType: item.exercise.loadType,
      },
      config: {
        sets: item.config?.sets ?? 3,
        minReps: item.config?.minReps ?? 6,
        maxReps: item.config?.maxReps ?? 10,
        currentLoad: item.config?.currentLoad ?? null,
        referenceLoad: item.config?.referenceLoad ?? null,
        increment: item.config?.increment ?? 5,
        restSeconds: item.config?.restSeconds ?? 90,
        notes: item.config?.notes ?? null,
        progressionRuleId: item.config?.progressionRuleId ?? null,
      },
    })),
  };
}

export async function getExerciseCatalog() {
  const user = await requireUser();
  return prisma.exercise.findMany({
    where: { userId: user.id },
    orderBy: [{ muscleGroup: "asc" }, { name: "asc" }],
    select: { id: true, name: true, muscleGroup: true, loadType: true },
  });
}

export async function getProgressionRules() {
  return prisma.progressionRule.findMany({
    orderBy: [{ isDefault: "desc" }, { name: "asc" }],
  });
}
