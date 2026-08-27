import Link from "next/link";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card, SectionTitle, Stat } from "@/components/ui/card";
import {
  formatDate,
  formatLoad,
  formatNumber,
  formatReps,
  plural,
} from "@/lib/format";
import { getSessionSummary } from "@/server/queries/sessions";

export const dynamic = "force-dynamic";

export default async function SessionSummaryPage({
  params,
}: PageProps<"/sessao/[id]/resumo">) {
  const { id } = await params;
  const summary = await getSessionSummary(id);
  if (!summary) notFound();

  const { totals } = summary;

  return (
    <main>
      <PageHeader
        backHref="/"
        eyebrow={
          summary.status === "COMPLETED" ? "Treino concluído" : "Em andamento"
        }
        title={`${summary.workout.name} — ${summary.workout.focus}`}
        subtitle={formatDate(summary.date)}
      />

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Exercícios" value={totals.exercises} />
        <Stat label="Séries" value={totals.totalSets} />
        <Stat
          label="Volume"
          value={formatNumber(Math.round(totals.totalVolume))}
          hint="kg"
        />
      </div>

      <Card className="mt-4 space-y-2">
        <p className="text-sm font-medium">Progressão desta sessão</p>
        <ul className="space-y-1 text-sm text-muted">
          <li>
            🟢 {plural(totals.increase, "exercício pronto", "exercícios prontos")}{" "}
            para aumentar carga
          </li>
          <li>
            🟡 {plural(totals.maintain, "exercício deve", "exercícios devem")}{" "}
            manter a carga
          </li>
          {totals.review > 0 ? (
            <li>
              🔴 {plural(totals.review, "exercício", "exercícios")} para reavaliar
            </li>
          ) : null}
        </ul>
      </Card>

      <section className="mt-6 space-y-3">
        <SectionTitle>Exercícios</SectionTitle>
        <div className="space-y-2">
          {summary.items.map((item) => (
            <Card key={item.exerciseSessionId} className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <Link
                    href={`/exercicios/${item.workoutExerciseId}`}
                    className="font-medium"
                  >
                    {item.name}
                  </Link>
                  <p className="tnum text-sm text-muted">
                    {formatLoad(item.load, item.loadType)} ·{" "}
                    {formatReps(item.reps)}
                  </p>
                </div>
                {item.status ? <StatusBadge status={item.status} /> : null}
              </div>

              {item.warmups.length > 0 ? (
                <p className="tnum text-xs text-muted">
                  Aquecimento:{" "}
                  {item.warmups
                    .map(
                      (set) =>
                        `${formatLoad(set.load, item.loadType, { short: true })} × ${set.reps}`,
                    )
                    .join(" · ")}
                </p>
              ) : null}

              {item.status === "INCREASE" && item.recommendedLoad != null ? (
                <p className="text-sm">
                  Próxima carga:{" "}
                  <span className="font-semibold">
                    {formatLoad(item.recommendedLoad, item.loadType)}
                  </span>
                </p>
              ) : null}
            </Card>
          ))}
        </div>
      </section>

      <div className="mt-6 flex gap-2">
        <ButtonLink href="/" className="flex-1">
          Voltar ao início
        </ButtonLink>
        <ButtonLink href="/dashboard" variant="outline" className="flex-1">
          Ver evolução
        </ButtonLink>
      </div>
    </main>
  );
}
