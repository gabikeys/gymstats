import { notFound } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { ButtonLink } from "@/components/ui/button";
import { getSessionSummary } from "@/server/queries/sessions";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function HistoryDetailPage({
  params,
}: PageProps<"/historico/[id]">) {
  const { id } = await params;
  const summary = await getSessionSummary(id);
  if (!summary) notFound();

  return (
    <main>
      <PageHeader
        backHref="/historico"
        eyebrow={formatDate(summary.date)}
        title={`${summary.workout.name} — ${summary.workout.focus}`}
        subtitle={`${summary.items.length} exercícios · ${summary.totals.totalSets} séries`}
      />
      <ButtonLink
        href={`/sessao/${summary.id}/resumo`}
        variant="outline"
        className="mb-4 w-full"
      >
        Ver resumo com progressão
      </ButtonLink>

      <div className="space-y-2">
        {summary.items.map((item) => (
          <div
            key={item.exerciseSessionId}
            className="rounded-2xl border border-border bg-surface p-4"
          >
            <p className="font-medium">{item.name}</p>
            <ul className="tnum mt-2 space-y-1 text-sm">
              {item.warmups.map((set, index) => (
                <li key={`w-${index}`} className="text-muted">
                  aquecimento · {set.load} × {set.reps}
                </li>
              ))}
              {item.reps.map((reps, index) => (
                <li key={`s-${index}`}>
                  Série {index + 1} · {item.load ?? "—"} × {reps}
                  {item.rirs[index] != null ? (
                    <span className="text-muted"> · RIR {item.rirs[index]}</span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </main>
  );
}
