import "server-only";

import {
  DEFAULT_PROGRESSION_RULE,
  calculateProgression,
  calculateVolume,
  workingLoadOf,
  type ProgressionResult,
  type ProgressionRuleConfig,
} from "@/domain/progression";
import type { LoadType, ProgressionStatus } from "@/domain/types";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";

export interface HistoryEntry {
  exerciseSessionId: string;
  workoutSessionId: string;
  date: Date;
  load: number;
  reps: number[];
  rirs: (number | null)[];
  volume: number;
  warmupSets: { load: number; reps: number }[];
  /** Veredito que aquela sessão gerou, recalculado na leitura. */
  status: ProgressionStatus;
}

export interface ExerciseConfigView {
  id: string;
  sets: number;
  minReps: number;
  maxReps: number;
  currentLoad: number | null;
  referenceLoad: number | null;
  increment: number;
  restSeconds: number;
  notes: string | null;
  ruleName: string;
}

export interface ExerciseProgression {
  workoutExerciseId: string;
  order: number;
  exercise: {
    id: string;
    name: string;
    muscleGroup: string;
    loadType: LoadType;
  };
  workout: { id: string; name: string; focus: string };
  config: ExerciseConfigView;
  progression: ProgressionResult;
  /** Carga a levar para a próxima série de trabalho. */
  suggestedLoad: number | null;
  last: HistoryEntry | null;
  history: HistoryEntry[];
  best: {
    load: number | null;
    reps: number | null;
    volume: number | null;
  };
}

const RULE_FALLBACK: ProgressionRuleConfig = DEFAULT_PROGRESSION_RULE;

const workoutExerciseInclude = {
  exercise: true,
  workout: true,
  config: { include: { progressionRule: true } },
} as const;

type WorkoutExerciseRecord = {
  id: string;
  order: number;
  exercise: {
    id: string;
    name: string;
    muscleGroup: string;
    loadType: LoadType;
  };
  workout: { id: string; name: string; focus: string };
  config: {
    id: string;
    sets: number;
    minReps: number;
    maxReps: number;
    currentLoad: number | null;
    referenceLoad: number | null;
    increment: number;
    restSeconds: number;
    notes: string | null;
    progressionRule: {
      name: string;
      setsAtMaxRequired: number | null;
      failuresAllowed: number;
      reviewsBeforeDeload: number;
      deloadPercent: number;
    } | null;
  } | null;
};

/** Configuração usável mesmo quando o registro ainda não existe no banco. */
function toConfigView(record: WorkoutExerciseRecord): ExerciseConfigView {
  const config = record.config;
  return {
    id: config?.id ?? "",
    sets: config?.sets ?? 3,
    minReps: config?.minReps ?? 6,
    maxReps: config?.maxReps ?? 10,
    currentLoad: config?.currentLoad ?? null,
    referenceLoad: config?.referenceLoad ?? null,
    increment: config?.increment ?? 5,
    restSeconds: config?.restSeconds ?? 90,
    notes: config?.notes ?? null,
    ruleName: config?.progressionRule?.name ?? "Progressão dupla (padrão)",
  };
}

function toRuleConfig(record: WorkoutExerciseRecord): ProgressionRuleConfig {
  const rule = record.config?.progressionRule;
  if (!rule) return RULE_FALLBACK;
  return {
    setsAtMaxRequired: rule.setsAtMaxRequired,
    failuresAllowed: rule.failuresAllowed,
    reviewsBeforeDeload: rule.reviewsBeforeDeload,
    deloadPercent: rule.deloadPercent,
  };
}

interface RawSession {
  id: string;
  workoutSessionId: string;
  workoutSession: { date: Date };
  sets: {
    kind: "WARMUP" | "WORKING";
    index: number;
    load: number;
    reps: number;
    rir: number | null;
  }[];
}

/**
 * Reconstrói o histórico e o veredito de cada sessão, em ordem cronológica.
 * O status de uma sessão depende da anterior (carga nova? sequência de 🔴?),
 * por isso a cadeia é recalculada do mais antigo para o mais novo.
 */
function buildHistory(
  sessions: RawSession[],
  config: ExerciseConfigView,
  rule: ProgressionRuleConfig,
  loadType: LoadType,
): { history: HistoryEntry[]; progression: ProgressionResult } {
  const chronological = [...sessions].sort(
    (a, b) => a.workoutSession.date.getTime() - b.workoutSession.date.getTime(),
  );

  const entries: HistoryEntry[] = [];
  let reviewStreak = 0;
  let previousLoad: number | null = null;
  let progression: ProgressionResult | null = null;

  for (const session of chronological) {
    const working = session.sets
      .filter((set) => set.kind === "WORKING")
      .sort((a, b) => a.index - b.index);
    if (working.length === 0) continue;

    const load = workingLoadOf(working) ?? 0;
    const result = calculateProgression({
      targetSets: config.sets,
      minReps: config.minReps,
      maxReps: config.maxReps,
      increment: config.increment,
      loadType,
      currentLoad: config.currentLoad,
      referenceLoad: config.referenceLoad,
      lastSession: {
        date: session.workoutSession.date,
        load,
        reps: working.map((set) => set.reps),
      },
      previousLoad,
      consecutiveReviews: reviewStreak,
      rule,
    });

    entries.push({
      exerciseSessionId: session.id,
      workoutSessionId: session.workoutSessionId,
      date: session.workoutSession.date,
      load,
      reps: working.map((set) => set.reps),
      rirs: working.map((set) => set.rir),
      volume: calculateVolume(working, loadType),
      warmupSets: session.sets
        .filter((set) => set.kind === "WARMUP")
        .sort((a, b) => a.index - b.index)
        .map((set) => ({ load: set.load, reps: set.reps })),
      status: result.status,
    });

    reviewStreak = result.status === "REVIEW" ? reviewStreak + 1 : 0;
    previousLoad = load;
    progression = result;
  }

  const fallback = calculateProgression({
    targetSets: config.sets,
    minReps: config.minReps,
    maxReps: config.maxReps,
    increment: config.increment,
    loadType,
    currentLoad: config.currentLoad,
    referenceLoad: config.referenceLoad,
    lastSession: null,
    rule,
  });

  return {
    history: entries.reverse(),
    progression: progression ?? fallback,
  };
}

function assemble(
  record: WorkoutExerciseRecord,
  sessions: RawSession[],
): ExerciseProgression {
  const config = toConfigView(record);
  const rule = toRuleConfig(record);
  const { history, progression } = buildHistory(
    sessions,
    config,
    rule,
    record.exercise.loadType,
  );

  const last = history[0] ?? null;
  const best = history.reduce<{
    load: number | null;
    reps: number | null;
    volume: number | null;
  }>(
    (acc, entry) => ({
      load: Math.max(acc.load ?? 0, entry.load) || null,
      reps: Math.max(acc.reps ?? 0, ...entry.reps) || null,
      volume: Math.max(acc.volume ?? 0, entry.volume) || null,
    }),
    { load: null, reps: null, volume: null },
  );

  return {
    workoutExerciseId: record.id,
    order: record.order,
    exercise: record.exercise,
    workout: record.workout,
    config,
    progression,
    suggestedLoad: progression.recommendedLoad ?? config.currentLoad,
    last,
    history,
    best,
  };
}

const HISTORY_TAKE = 30;

async function loadSessions(
  workoutExerciseIds: string[],
  excludeWorkoutSessionId?: string,
): Promise<Map<string, RawSession[]>> {
  if (workoutExerciseIds.length === 0) return new Map();

  const sessions = await prisma.exerciseSession.findMany({
    where: {
      workoutExerciseId: { in: workoutExerciseIds },
      completedAt: { not: null },
      ...(excludeWorkoutSessionId
        ? { workoutSessionId: { not: excludeWorkoutSessionId } }
        : {}),
    },
    select: {
      id: true,
      workoutExerciseId: true,
      workoutSessionId: true,
      workoutSession: { select: { date: true } },
      sets: {
        select: { kind: true, index: true, load: true, reps: true, rir: true },
      },
    },
    orderBy: { workoutSession: { date: "desc" } },
    take: HISTORY_TAKE * Math.max(1, workoutExerciseIds.length),
  });

  const grouped = new Map<string, RawSession[]>();
  for (const session of sessions) {
    const list = grouped.get(session.workoutExerciseId) ?? [];
    if (list.length < HISTORY_TAKE) list.push(session);
    grouped.set(session.workoutExerciseId, list);
  }
  return grouped;
}

/** Progressão de todos os exercícios de um treino, na ordem de execução. */
export async function getWorkoutProgression(
  workoutId: string,
  options: { excludeWorkoutSessionId?: string } = {},
): Promise<ExerciseProgression[]> {
  const user = await requireUser();
  const records = await prisma.workoutExercise.findMany({
    where: { workoutId, workout: { userId: user.id } },
    include: workoutExerciseInclude,
    orderBy: { order: "asc" },
  });

  const sessions = await loadSessions(
    records.map((record) => record.id),
    options.excludeWorkoutSessionId,
  );

  return records.map((record) =>
    assemble(record as WorkoutExerciseRecord, sessions.get(record.id) ?? []),
  );
}

/** Progressão de um exercício específico dentro de um treino. */
export async function getExerciseProgression(
  workoutExerciseId: string,
  options: { excludeWorkoutSessionId?: string } = {},
): Promise<ExerciseProgression | null> {
  const user = await requireUser();
  const record = await prisma.workoutExercise.findFirst({
    where: { id: workoutExerciseId, workout: { userId: user.id } },
    include: workoutExerciseInclude,
  });
  if (!record) return null;

  const sessions = await loadSessions(
    [record.id],
    options.excludeWorkoutSessionId,
  );
  return assemble(record as WorkoutExerciseRecord, sessions.get(record.id) ?? []);
}

/** Progressão de todos os exercícios cadastrados — base do dashboard. */
export async function getAllProgressions(): Promise<ExerciseProgression[]> {
  const user = await requireUser();
  const records = await prisma.workoutExercise.findMany({
    where: { workout: { userId: user.id } },
    include: workoutExerciseInclude,
    orderBy: [{ workout: { order: "asc" } }, { order: "asc" }],
  });

  const sessions = await loadSessions(records.map((record) => record.id));

  return records.map((record) =>
    assemble(record as WorkoutExerciseRecord, sessions.get(record.id) ?? []),
  );
}
