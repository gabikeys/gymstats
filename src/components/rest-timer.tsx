"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { formatDuration } from "@/lib/format";
import { cn } from "@/lib/utils";

interface RestTimerApi {
  start: (seconds: number) => void;
  stop: () => void;
  remaining: number | null;
}

const RestTimerContext = createContext<RestTimerApi | null>(null);

export function useRestTimer(): RestTimerApi {
  const context = useContext(RestTimerContext);
  if (!context) {
    throw new Error("useRestTimer precisa estar dentro de RestTimerProvider");
  }
  return context;
}

const PRESETS = [60, 90, 120, 180];

export function RestTimerProvider({ children }: { children: ReactNode }) {
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState<number | null>(null);
  const alerted = useRef(false);

  const start = useCallback((seconds: number) => {
    alerted.current = false;
    setEndsAt(Date.now() + seconds * 1000);
    setRemaining(seconds);
  }, []);

  const stop = useCallback(() => {
    setEndsAt(null);
    setRemaining(null);
  }, []);

  useEffect(() => {
    if (endsAt == null) return;
    // O contador vive do relógio, não da contagem de ticks: sobrevive à
    // tela bloqueada e a abas em segundo plano.
    const tick = () => {
      const left = Math.round((endsAt - Date.now()) / 1000);
      setRemaining(left);
      if (left <= 0 && !alerted.current) {
        alerted.current = true;
        if (typeof navigator !== "undefined" && "vibrate" in navigator) {
          navigator.vibrate?.([180, 90, 180]);
        }
      }
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [endsAt]);

  const api = useMemo(
    () => ({ start, stop, remaining }),
    [start, stop, remaining],
  );

  const done = remaining != null && remaining <= 0;

  return (
    <RestTimerContext.Provider value={api}>
      {children}
      {remaining != null ? (
        <div className="fixed inset-x-0 bottom-16 z-50 px-4 safe-bottom">
          <div
            className={cn(
              "mx-auto flex w-full max-w-xl items-center gap-3 rounded-2xl border px-4 py-3 shadow-lg backdrop-blur",
              done
                ? "border-emerald-500/40 bg-emerald-500/15"
                : "border-border bg-surface/95",
            )}
            role="status"
            aria-live="polite"
          >
            <span className="text-xs font-semibold uppercase tracking-widest text-muted">
              {done ? "Vai!" : "Descanso"}
            </span>
            <span className="tnum flex-1 text-2xl font-semibold">
              {formatDuration(Math.max(0, remaining))}
            </span>
            <button
              type="button"
              onClick={() => start(Math.max(0, remaining) + 30)}
              className="rounded-lg border border-border px-2 py-1 text-xs"
            >
              +30s
            </button>
            <button
              type="button"
              onClick={stop}
              className="rounded-lg bg-surface-2 px-3 py-1 text-xs font-medium"
            >
              Encerrar
            </button>
          </div>
        </div>
      ) : null}
    </RestTimerContext.Provider>
  );
}

/** Botões de descanso rápido, com o tempo configurado do exercício em destaque. */
export function RestTimerButtons({
  configured,
  className,
}: {
  configured?: number;
  className?: string;
}) {
  const { start } = useRestTimer();
  const presets = Array.from(
    new Set([configured, ...PRESETS].filter((value): value is number => !!value)),
  ).sort((a, b) => a - b);

  return (
    <div className={cn("flex flex-wrap gap-2", className)}>
      <span className="self-center text-xs uppercase tracking-wide text-muted">
        Descanso
      </span>
      {presets.map((seconds) => (
        <button
          key={seconds}
          type="button"
          onClick={() => start(seconds)}
          className={cn(
            "rounded-lg border px-3 py-1.5 text-sm",
            seconds === configured
              ? "border-accent/50 bg-accent/10 font-medium text-accent"
              : "border-border bg-surface-2",
          )}
        >
          {seconds < 60
            ? `${seconds}s`
            : seconds % 60 === 0
              ? `${seconds / 60}min`
              : `${Math.floor(seconds / 60)}min${seconds % 60}`}
        </button>
      ))}
    </div>
  );
}
