import "server-only";

import {
  calculateVolume,
  evaluateWorkoutPerformance,
} from "@/domain/progression";
import type { LoadType, ProgressionStatus, SessionStatus } from "@/domain/types";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";

import { getWorkoutProgression, type ExerciseProgression } from "./exercises";

export interface LoggedSet {
  index: number;
  load: number;
  reps: number;
  rir: number | null;
}

export interface SessionExerciseView extends ExerciseProgression {
  logged: {
    exerciseSessionId: string;
    workingSets: LoggedSet[];
    warmupSets: LoggedSet[];
    notes: string | null;
    completedAt: Date | null;
    status: ProgressionStatus | null;
    recommendedLoad: number | null;
  } | null;
}

export interface SessionBoard {
  id: string;
  date: Date;
  status: SessionStatus;
  notes: string | null;
  workout: { id: string; name: string; focus: string };
  exercises: SessionExerciseView[];
  doneCount: number;
}

/** Sessão em andamento, se houver. Só uma por vez, por design. */
export async function getActiveSession() {
  const user = await requireUser();
  return prisma.workoutSession.findFirst({
    where: { userId: user.id, status: "IN_PROGRESS" },
    orderBy: { date: "desc" },
    include: { workout: true, exercises: { select: { id: true } } },
  });
}

export async function getSessionBoard(
  sessionId: string,
): Promise<SessionBoard | null> {
  const user = await requireUser();
  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: user.id },
    include: {
      workout: true,
      exercises: {
        include: { sets: { orderBy: { index: "asc" } } },
      },
    },
  });
  if (!session) return null;

  // O histórico usado para recomendar exclui a própria sessão em andamento.
  const progression = await getWorkoutProgression(session.workoutId, {
    excludeWorkoutSessionId: session.id,
  });

  const loggedByExercise = new Map(
    session.exercises.map((item) => [item.workoutExerciseId, item]),
  );

  const exercises: SessionExerciseView[] = progression.map((item) => {
    const logged = loggedByExercise.get(item.workoutExerciseId);
    return {
      ...item,
      logged: logged
        ? {
            exerciseSessionId: logged.id,
            workingSets: logged.sets
              .filter((set) => set.kind === "WORKING")
              .map((set) => ({
                index: set.index,
                load: set.load,
                reps: set.reps,
                rir: set.rir,
              })),
            warmupSets: logged.sets
              .filter((set) => set.kind === "WARMUP")
              .map((set) => ({
                index: set.index,
                load: set.load,
                reps: set.reps,
                rir: set.rir,
              })),
            notes: logged.notes,
            completedAt: logged.completedAt,
            status: logged.status,
            recommendedLoad: logged.recommendedLoad,
          }
        : null,
    };
  });

  return {
    id: session.id,
    date: session.date,
    status: session.status,
    notes: session.notes,
    workout: {
      id: session.workout.id,
      name: session.workout.name,
      focus: session.workout.focus,
    },
    exercises,
    doneCount: exercises.filter((item) => item.logged?.completedAt).length,
  };
}

export interface SessionSummaryItem {
  exerciseSessionId: string;
  workoutExerciseId: string;
  name: string;
  loadType: LoadType;
  load: number | null;
  reps: number[];
  rirs: (number | null)[];
  warmups: { load: number; reps: number }[];
  status: ProgressionStatus | null;
  recommendedLoad: number | null;
  volume: number;
}

export interface SessionSummary {
  id: string;
  date: Date;
  status: SessionStatus;
  notes: string | null;
  workout: { id: string; name: string; focus: string };
  items: SessionSummaryItem[];
  totals: ReturnType<typeof evaluateWorkoutPerformance>;
}

export async function getSessionSummary(
  sessionId: string,
): Promise<SessionSummary | null> {
  const user = await requireUser();
  const session = await prisma.workoutSession.findFirst({
    where: { id: sessionId, userId: user.id },
    include: {
      workout: true,
      exercises: {
        orderBy: { order: "asc" },
        include: {
          sets: { orderBy: { index: "asc" } },
          workoutExercise: { include: { exercise: true } },
        },
      },
    },
  });
  if (!session) return null;

  const items: SessionSummaryItem[] = session.exercises.map((item) => {
    const working = item.sets.filter((set) => set.kind === "WORKING");
    const loadType = item.workoutExercise.exercise.loadType;
    return {
      exerciseSessionId: item.id,
      workoutExerciseId: item.workoutExerciseId,
      name: item.workoutExercise.exercise.name,
      loadType,
      load: item.workingLoad,
      reps: working.map((set) => set.reps),
      rirs: working.map((set) => set.rir),
      warmups: item.sets
        .filter((set) => set.kind === "WARMUP")
        .map((set) => ({ load: set.load, reps: set.reps })),
      status: item.status,
      recommendedLoad: item.recommendedLoad,
      volume: calculateVolume(working, loadType),
    };
  });

  return {
    id: session.id,
    date: session.date,
    status: session.status,
    notes: session.notes,
    workout: {
      id: session.workout.id,
      name: session.workout.name,
      focus: session.workout.focus,
    },
    items,
    totals: evaluateWorkoutPerformance(
      items.map((item) => ({
        status: item.status ?? "MAINTAIN",
        loadType: item.loadType,
        sets: item.reps.map((reps) => ({ load: item.load ?? 0, reps })),
      })),
    ),
  };
}

export interface HistoryListItem {
  id: string;
  date: Date;
  status: SessionStatus;
  workout: { id: string; name: string; focus: string };
  exerciseCount: number;
  setCount: number;
  increases: number;
}

export async function getSessionHistory(take = 40): Promise<HistoryListItem[]> {
  const user = await requireUser();
  const sessions = await prisma.workoutSession.findMany({
    where: { userId: user.id },
    orderBy: { date: "desc" },
    take,
    include: {
      workout: true,
      exercises: { include: { sets: { select: { kind: true } } } },
    },
  });

  return sessions.map((session) => ({
    id: session.id,
    date: session.date,
    status: session.status,
    workout: {
      id: session.workout.id,
      name: session.workout.name,
      focus: session.workout.focus,
    },
    exerciseCount: session.exercises.length,
    setCount: session.exercises.reduce(
      (total, item) =>
        total + item.sets.filter((set) => set.kind === "WORKING").length,
      0,
    ),
    increases: session.exercises.filter((item) => item.status === "INCREASE")
      .length,
  }));
}
