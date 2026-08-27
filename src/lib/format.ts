import type { LoadType, ProgressionStatus } from "@/domain/types";

const numberFormatter = new Intl.NumberFormat("pt-BR", {
  maximumFractionDigits: 2,
});

export function formatNumber(value: number): string {
  return numberFormatter.format(value);
}

/** Sufixo da unidade de carga, para labels de input. */
export function loadUnit(loadType: LoadType): string {
  switch (loadType) {
    case "PER_SIDE_KG":
      return "kg/lado";
    case "PLATES":
      return "placas";
    default:
      return "kg";
  }
}

/** "25 kg/lado", "6 placas", "8 kg (halter)", "170 kg". */
export function formatLoad(
  load: number | null | undefined,
  loadType: LoadType,
  options: { short?: boolean } = {},
): string {
  if (load == null) return "—";
  const value = formatNumber(load);
  switch (loadType) {
    case "PER_SIDE_KG":
      return `${value} kg/lado`;
    case "PLATES":
      return `${value} ${load === 1 ? "placa" : "placas"}`;
    case "DUMBBELL_KG":
      return options.short ? `${value} kg` : `${value} kg (halter)`;
    default:
      return `${value} kg`;
  }
}

/** "8/8/8" */
export function formatReps(reps: number[]): string {
  return reps.length > 0 ? reps.join("/") : "—";
}

/** "6–10 reps" */
export function formatRange(minReps: number, maxReps: number): string {
  return `${minReps}–${maxReps}`;
}

/** "1 exercício" / "4 exercícios" */
export function plural(count: number, singular: string, many: string): string {
  return `${count} ${count === 1 ? singular : many}`;
}

export function formatDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

export function formatShortDate(date: Date | string): string {
  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
  });
}

export function formatWeekday(date: Date | string): string {
  const label = new Date(date).toLocaleDateString("pt-BR", { weekday: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** "há 3 dias", "hoje", "ontem" */
export function formatRelativeDay(date: Date | string): string {
  const target = new Date(date);
  const startOfDay = (value: Date) =>
    new Date(value.getFullYear(), value.getMonth(), value.getDate()).getTime();
  const days = Math.round(
    (startOfDay(new Date()) - startOfDay(target)) / 86_400_000,
  );
  if (days === 0) return "hoje";
  if (days === 1) return "ontem";
  if (days < 0) return formatDate(target);
  if (days < 30) return `há ${days} dias`;
  return formatDate(target);
}

export function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const rest = Math.floor(seconds % 60);
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

export const STATUS_META: Record<
  ProgressionStatus,
  { emoji: string; label: string; className: string; dot: string }
> = {
  INCREASE: {
    emoji: "🟢",
    label: "Aumentar",
    className:
      "bg-emerald-500/12 text-emerald-700 ring-emerald-600/25 dark:text-emerald-300 dark:ring-emerald-400/25",
    dot: "bg-emerald-500",
  },
  MAINTAIN: {
    emoji: "🟡",
    label: "Manter",
    className:
      "bg-amber-500/12 text-amber-700 ring-amber-600/25 dark:text-amber-300 dark:ring-amber-400/25",
    dot: "bg-amber-500",
  },
  REVIEW: {
    emoji: "🔴",
    label: "Reavaliar",
    className:
      "bg-rose-500/12 text-rose-700 ring-rose-600/25 dark:text-rose-300 dark:ring-rose-400/25",
    dot: "bg-rose-500",
  },
};
