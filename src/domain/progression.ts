import type {
  LoadType,
  PerformedSet,
  ProgressionStatus,
  SessionSummary,
} from "./types";

/**
 * MOTOR DE PROGRESSÃO DUPLA (double progression)
 * ------------------------------------------------------------------
 * Regra: primeiro se constroem repetições dentro da faixa com a carga atual;
 * só quando TODAS as séries válidas atingem o topo da faixa a carga sobe.
 * Ao subir a carga, a queda natural de repetições NÃO é tratada como regressão.
 *
 * Todas as funções aqui são puras — sem Prisma, sem React, sem I/O.
 */

/** Parâmetros configuráveis da regra (entidade ProgressionRule). */
export interface ProgressionRuleConfig {
  /**
   * Quantas séries precisam atingir o topo da faixa para liberar o aumento.
   * `null` = todas as séries previstas (padrão da progressão dupla).
   */
  setsAtMaxRequired: number | null;
  /** Quantas séries podem ficar abaixo do mínimo antes de marcar 🔴. */
  failuresAllowed: number;
  /** Sessões 🔴 consecutivas antes de recomendar redução de carga. */
  reviewsBeforeDeload: number;
  /** Redução aplicada no deload, como fração da carga (0.1 = -10%). */
  deloadPercent: number;
}

export const DEFAULT_PROGRESSION_RULE: ProgressionRuleConfig = {
  setsAtMaxRequired: null,
  failuresAllowed: 0,
  reviewsBeforeDeload: 2,
  deloadPercent: 0.1,
};

export interface ProgressionInput {
  /** Número de séries válidas previstas para o exercício. */
  targetSets: number;
  minReps: number;
  maxReps: number;
  /** Incremento de carga disponível na academia (kg, kg/lado ou placas). */
  increment: number;
  loadType: LoadType;
  /** Carga de trabalho configurada hoje. `null` = ainda não cadastrada. */
  currentLoad: number | null;
  /** Peso máximo / referência pessoal, quando existir. */
  referenceLoad?: number | null;
  /** Última sessão registrada (apenas séries válidas). */
  lastSession?: SessionSummary | null;
  /** Carga usada na sessão anterior à última — detecta "carga nova". */
  previousLoad?: number | null;
  /** Quantas sessões 🔴 consecutivas já aconteceram antes desta análise. */
  consecutiveReviews?: number;
  rule?: ProgressionRuleConfig;
}

export interface ProgressionResult {
  status: ProgressionStatus;
  /** Título curto para a UI. Ex.: "Aumentar carga". */
  title: string;
  /** Explicação em texto — a cor nunca é a única portadora da informação. */
  message: string;
  /** Carga sugerida para a próxima sessão. */
  recommendedLoad: number | null;
  /** A carga recomendada difere da usada na última sessão. */
  loadChanged: boolean;
  /** Metas de repetição por série para a próxima sessão. */
  repTargets: number[];
  /** Séries válidas que atingiram o topo da faixa na última sessão. */
  setsAtMax: number;
  /** Séries válidas abaixo do mínimo da faixa na última sessão. */
  setsBelowMin: number;
  /** A última sessão foi a estreia de uma carga maior. */
  isNewLoad: boolean;
  /** Existe histórico suficiente para analisar. */
  hasHistory: boolean;
}

/** Arredonda a carga ao formato utilizável: placas são sempre inteiras. */
export function roundLoad(load: number, loadType: LoadType): number {
  if (loadType === "PLATES") return Math.max(1, Math.round(load));
  return Math.max(0, Math.round(load * 100) / 100);
}

/**
 * Carga efetiva para cálculo de volume: barra por lado e halteres contam os
 * dois lados. Placas não têm quilagem conhecida e são somadas como unidade.
 */
export function effectiveLoad(load: number, loadType: LoadType): number {
  return loadType === "PER_SIDE_KG" || loadType === "DUMBBELL_KG"
    ? load * 2
    : load;
}

/** Volume = soma de (carga efetiva x repetições). */
export function calculateVolume(
  sets: PerformedSet[],
  loadType: LoadType = "TOTAL_KG",
): number {
  return sets.reduce(
    (total, set) => total + effectiveLoad(set.load, loadType) * set.reps,
    0,
  );
}

/** Próxima carga disponível, respeitando o incremento do exercício. */
export function getNextRecommendedLoad(
  load: number,
  increment: number,
  loadType: LoadType,
  direction: 1 | -1 = 1,
): number {
  const next = load + increment * direction;
  return roundLoad(direction === -1 ? Math.max(next, increment) : next, loadType);
}

/**
 * Metas de repetição da próxima sessão, mantendo a carga.
 *
 * 1. Toda série abaixo do mínimo da faixa sobe para o mínimo (é o piso).
 * 2. A primeira série que ainda não chegou ao topo ganha +1 repetição.
 *
 * Ex.: 6/6/5 na faixa 6–10 vira 7/6/6. 8/8/8 vira 9/8/8. 10/9/8 vira 10/10/8.
 */
export function buildRepTargets(
  reps: number[],
  minReps: number,
  maxReps: number,
  targetSets: number,
): number[] {
  const targets: number[] = [];
  for (let i = 0; i < targetSets; i += 1) {
    const done = reps[i];
    targets.push(Math.min(maxReps, Math.max(minReps, done ?? minReps)));
  }
  if (reps.length > 0) {
    const indexToBump = targets.findIndex((value) => value < maxReps);
    if (indexToBump >= 0) {
      targets[indexToBump] = Math.min(maxReps, targets[indexToBump] + 1);
    }
  }
  return targets;
}

const STATUS_TITLE: Record<ProgressionStatus, string> = {
  INCREASE: "Aumentar carga",
  MAINTAIN: "Manter carga",
  REVIEW: "Reavaliar carga",
};

/** Analisa a última sessão e responde: aumentar, manter ou reavaliar? */
export function calculateProgression(
  input: ProgressionInput,
): ProgressionResult {
  const {
    targetSets,
    minReps,
    maxReps,
    increment,
    loadType,
    currentLoad,
    lastSession,
    previousLoad = null,
    consecutiveReviews = 0,
    rule = DEFAULT_PROGRESSION_RULE,
  } = input;

  const reps = lastSession?.reps ?? [];

  if (!lastSession || reps.length === 0) {
    return {
      status: "MAINTAIN",
      title: currentLoad == null ? "Definir carga" : "Primeiro registro",
      message:
        currentLoad == null
          ? "Cadastre a carga de trabalho deste exercício para começar a acompanhar a progressão."
          : `Sem histórico ainda. Faça ${targetSets} séries de ${minReps}–${maxReps} repetições e registre o resultado.`,
      recommendedLoad: currentLoad,
      loadChanged: false,
      repTargets: Array.from({ length: targetSets }, () => minReps),
      setsAtMax: 0,
      setsBelowMin: 0,
      isNewLoad: false,
      hasHistory: false,
    };
  }

  const load = lastSession.load;
  const setsAtMax = reps.filter((value) => value >= maxReps).length;
  const setsBelowMin = reps.filter((value) => value < minReps).length;
  const setsAtMaxRequired = rule.setsAtMaxRequired ?? targetSets;
  const isNewLoad = previousLoad != null && load > previousLoad;

  const completedAllSets = reps.length >= targetSets;
  const conqueredRange =
    completedAllSets && setsBelowMin === 0 && setsAtMax >= setsAtMaxRequired;

  let status: ProgressionStatus;
  if (conqueredRange) {
    status = "INCREASE";
  } else if (setsBelowMin > rule.failuresAllowed && !isNewLoad) {
    status = "REVIEW";
  } else {
    status = "MAINTAIN";
  }

  const formattedReps = reps.join("/");
  let recommendedLoad = load;
  let message: string;

  if (status === "INCREASE") {
    recommendedLoad = getNextRecommendedLoad(load, increment, loadType, 1);
    message = `Você atingiu ${formattedReps} — todas as séries no topo da faixa. Suba a carga e recomece a faixa em ${minReps} repetições.`;
  } else if (status === "REVIEW") {
    const shouldDeload = consecutiveReviews + 1 >= rule.reviewsBeforeDeload;
    if (shouldDeload) {
      const byPercent = load * (1 - rule.deloadPercent);
      const byIncrement = load - increment;
      const target = Math.max(Math.min(byPercent, byIncrement), 0);
      recommendedLoad = roundLoad(target, loadType);
      if (recommendedLoad >= load) {
        recommendedLoad = getNextRecommendedLoad(load, increment, loadType, -1);
      }
      message = `Segunda sessão seguida abaixo de ${minReps} repetições (${formattedReps}). Reduza a carga e reconstrua a faixa.`;
    } else {
      message = `Você ficou abaixo do mínimo da faixa (${formattedReps}, meta ${minReps}–${maxReps}). Repita a carga cuidando de descanso e execução antes de reduzir.`;
    }
  } else if (isNewLoad) {
    message =
      "Você aumentou a carga. Agora construa repetições antes de subir o peso de novo — a queda de reps é esperada.";
  } else if (setsAtMax > 0) {
    message = `Faltam séries no topo da faixa (${formattedReps}). Só aumente quando todas chegarem a ${maxReps}.`;
  } else {
    message = `Mantenha a carga e tente somar repetições em relação a ${formattedReps}.`;
  }

  const repTargets =
    status === "INCREASE"
      ? Array.from({ length: targetSets }, () => minReps)
      : buildRepTargets(reps, minReps, maxReps, targetSets);

  return {
    status,
    title: STATUS_TITLE[status],
    message,
    recommendedLoad,
    loadChanged: recommendedLoad !== load,
    repTargets,
    setsAtMax,
    setsBelowMin,
    isNewLoad,
    hasHistory: true,
  };
}

export interface WorkoutPerformanceItem {
  status: ProgressionStatus;
  sets: PerformedSet[];
  loadType: LoadType;
}

export interface WorkoutPerformance {
  exercises: number;
  totalSets: number;
  totalReps: number;
  /** Tonelagem: só exercícios medidos em kg entram na soma. */
  totalVolume: number;
  increase: number;
  maintain: number;
  review: number;
}

/** Consolida o desempenho de uma sessão inteira (tela "treino concluído"). */
export function evaluateWorkoutPerformance(
  items: WorkoutPerformanceItem[],
): WorkoutPerformance {
  return items.reduce<WorkoutPerformance>(
    (acc, item) => {
      acc.exercises += 1;
      acc.totalSets += item.sets.length;
      acc.totalReps += item.sets.reduce((sum, set) => sum + set.reps, 0);
      if (item.loadType !== "PLATES") {
        acc.totalVolume += calculateVolume(item.sets, item.loadType);
      }
      if (item.status === "INCREASE") acc.increase += 1;
      else if (item.status === "REVIEW") acc.review += 1;
      else acc.maintain += 1;
      return acc;
    },
    {
      exercises: 0,
      totalSets: 0,
      totalReps: 0,
      totalVolume: 0,
      increase: 0,
      maintain: 0,
      review: 0,
    },
  );
}

/**
 * Carga de trabalho de uma sessão: a menor carga entre as séries válidas.
 * Se o usuário fez 25/25/22,5 (drop na última), a carga de trabalho é 22,5 —
 * conservador de propósito, para nunca recomendar aumento indevido.
 */
export function workingLoadOf(sets: PerformedSet[]): number | null {
  if (sets.length === 0) return null;
  return sets.reduce((min, set) => Math.min(min, set.load), sets[0].load);
}
