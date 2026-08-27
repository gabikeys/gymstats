"use client";

import { useRef, useState } from "react";

import type { LoadType } from "@/domain/types";
import { formatLoad, formatNumber, formatShortDate } from "@/lib/format";
import { cn } from "@/lib/utils";

/**
 * A formatação viaja como dado, não como função: Server Components não podem
 * passar callbacks para Client Components.
 */
export interface ChartFormat {
  kind: "load" | "reps" | "volume";
  loadType: LoadType;
}

export function formatChartValue(value: number, format: ChartFormat): string {
  if (format.kind === "load") {
    return formatLoad(value, format.loadType, { short: true });
  }
  if (format.kind === "reps") return `${formatNumber(value)} reps`;
  return format.loadType === "PLATES"
    ? `${formatNumber(value)} placa·reps`
    : `${formatNumber(value)} kg`;
}

export interface ChartPoint {
  date: Date | string;
  value: number;
  /** Texto auxiliar mostrado no tooltip (ex.: "8/8/8"). */
  detail?: string;
}

const WIDTH = 320;
const HEIGHT = 130;
const PAD_X = 10;
const PAD_TOP = 14;
const PAD_BOTTOM = 22;

/**
 * Gráfico de linha de série única: o título já diz o que é, então não há
 * legenda — e só o último ponto recebe rótulo direto, para não poluir.
 * O histórico em tabela logo abaixo é a versão acessível dos mesmos dados.
 */
export function ProgressChart({
  points,
  title,
  format,
  className,
}: {
  points: ChartPoint[];
  title: string;
  format: ChartFormat;
  className?: string;
}) {
  const formatValue = (value: number) => formatChartValue(value, format);
  const ref = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);

  if (points.length < 2) {
    return (
      <div
        className={cn(
          "rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted",
          className,
        )}
      >
        {title}: são necessárias pelo menos duas sessões para desenhar a
        evolução.
      </div>
    );
  }

  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || Math.max(1, max * 0.1);
  const low = min - span * 0.15;
  const high = max + span * 0.15;

  const x = (index: number) =>
    PAD_X + (index / (points.length - 1)) * (WIDTH - PAD_X * 2);
  const y = (value: number) =>
    PAD_TOP +
    (1 - (value - low) / (high - low)) * (HEIGHT - PAD_TOP - PAD_BOTTOM);

  const path = points
    .map((point, index) => `${index === 0 ? "M" : "L"}${x(index)} ${y(point.value)}`)
    .join(" ");

  const activePoint = active != null ? points[active] : null;

  function handlePointer(event: React.PointerEvent<SVGSVGElement>) {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const ratio = (event.clientX - rect.left) / rect.width;
    const index = Math.round(ratio * (points.length - 1));
    setActive(Math.max(0, Math.min(points.length - 1, index)));
  }

  return (
    <figure className={cn("relative", className)}>
      <figcaption className="mb-1 text-xs font-medium uppercase tracking-wide text-muted">
        {title}
      </figcaption>

      <svg
        ref={ref}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        width="100%"
        height="auto"
        role="img"
        aria-label={`${title}: de ${formatValue(points[0].value)} a ${formatValue(
          points[points.length - 1].value,
        )}`}
        className="touch-pan-y overflow-visible"
        onPointerMove={handlePointer}
        onPointerDown={handlePointer}
        onPointerLeave={() => setActive(null)}
      >
        {[0, 0.5, 1].map((ratio) => {
          const lineY = PAD_TOP + ratio * (HEIGHT - PAD_TOP - PAD_BOTTOM);
          return (
            <line
              key={ratio}
              x1={0}
              x2={WIDTH}
              y1={lineY}
              y2={lineY}
              stroke="currentColor"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              className="text-border"
            />
          );
        })}

        {activePoint ? (
          <line
            x1={x(active as number)}
            x2={x(active as number)}
            y1={PAD_TOP - 6}
            y2={HEIGHT - PAD_BOTTOM}
            stroke="currentColor"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            className="text-muted"
          />
        ) : null}

        <path
          d={path}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
          className="text-accent"
        />

        {points.map((point, index) => (
          <circle
            key={index}
            cx={x(index)}
            cy={y(point.value)}
            r={index === points.length - 1 || index === active ? 4 : 2.5}
            className="fill-surface text-accent"
            stroke="currentColor"
            strokeWidth={2}
            vectorEffect="non-scaling-stroke"
          />
        ))}

        <text
          x={x(points.length - 1)}
          y={y(points[points.length - 1].value) - 10}
          textAnchor="end"
          className="fill-current text-[11px] font-medium text-text"
        >
          {formatValue(points[points.length - 1].value)}
        </text>

        <text
          x={PAD_X}
          y={HEIGHT - 6}
          className="fill-current text-[10px] text-muted"
        >
          {formatShortDate(points[0].date)}
        </text>
        <text
          x={WIDTH - PAD_X}
          y={HEIGHT - 6}
          textAnchor="end"
          className="fill-current text-[10px] text-muted"
        >
          {formatShortDate(points[points.length - 1].date)}
        </text>
      </svg>

      {activePoint ? (
        <div
          className="pointer-events-none absolute top-4 z-10 -translate-x-1/2 rounded-lg border border-border bg-surface px-2 py-1 text-xs shadow-md"
          style={{
            left: `${((active as number) / (points.length - 1)) * 100}%`,
          }}
        >
          <p className="tnum font-medium">{formatValue(activePoint.value)}</p>
          <p className="text-muted">{formatShortDate(activePoint.date)}</p>
          {activePoint.detail ? (
            <p className="tnum text-muted">{activePoint.detail}</p>
          ) : null}
        </div>
      ) : null}
    </figure>
  );
}
