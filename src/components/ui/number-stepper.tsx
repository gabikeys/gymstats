"use client";

import { cn } from "@/lib/utils";

/**
 * Entrada numérica com botões grandes de −/+.
 * Feita para ser usada com uma mão, suada, no meio da série.
 */
export function NumberStepper({
  value,
  onChange,
  step = 1,
  min = 0,
  max,
  unit,
  label,
  size = "md",
  className,
  inputId,
}: {
  value: number | null;
  onChange: (value: number | null) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  label: string;
  size?: "md" | "lg";
  className?: string;
  inputId?: string;
}) {
  const clamp = (next: number) => {
    const bounded = Math.max(min, max != null ? Math.min(max, next) : next);
    return Math.round(bounded * 100) / 100;
  };

  const bump = (direction: 1 | -1) => {
    const base = value ?? min;
    onChange(clamp(base + step * direction));
  };

  const buttonSize = size === "lg" ? "h-14 w-14 text-2xl" : "h-11 w-11 text-xl";
  const inputSize = size === "lg" ? "h-14 text-2xl" : "h-11 text-lg";

  return (
    <div className={cn("flex items-stretch gap-2", className)}>
      <button
        type="button"
        onClick={() => bump(-1)}
        aria-label={`Diminuir ${label}`}
        className={cn(
          "shrink-0 rounded-xl border border-border bg-surface-2 font-medium active:scale-95",
          buttonSize,
        )}
      >
        −
      </button>
      <div className="relative flex-1">
        <input
          id={inputId}
          type="number"
          inputMode="decimal"
          step={step}
          min={min}
          max={max}
          value={value ?? ""}
          aria-label={label}
          onChange={(event) => {
            const raw = event.target.value;
            onChange(raw === "" ? null : Number(raw));
          }}
          className={cn(
            "tnum w-full rounded-xl border border-border bg-surface text-center font-semibold text-text focus:border-ring",
            inputSize,
            unit ? "pr-14" : "",
          )}
        />
        {unit ? (
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[10px] leading-none text-muted">
            {unit}
          </span>
        ) : null}
      </div>
      <button
        type="button"
        onClick={() => bump(1)}
        aria-label={`Aumentar ${label}`}
        className={cn(
          "shrink-0 rounded-xl border border-border bg-surface-2 font-medium active:scale-95",
          buttonSize,
        )}
      >
        +
      </button>
    </div>
  );
}
