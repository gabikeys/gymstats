import Link from "next/link";

import { PageHeader } from "@/components/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/card";
import { formatDate, formatWeekday, plural } from "@/lib/format";
import { getSessionHistory } from "@/server/queries/sessions";

export const dynamic = "force-dynamic";

export default async function HistoryPage() {
  const sessions = await getSessionHistory();

  return (
    <main>
      <PageHeader
        title="Histórico"
        subtitle="Todos os treinos registrados, do mais recente ao mais antigo."
      />

      {sessions.length === 0 ? (
        <EmptyState
          title="Nenhum treino registrado"
          description="Assim que você registrar o primeiro treino ele aparece aqui."
        />
      ) : (
        <ul className="space-y-2">
          {sessions.map((session) => (
            <li key={session.id}>
              <Link
                href={`/historico/${session.id}`}
                className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface p-4"
              >
                <div className="min-w-0">
                  <p className="font-medium">
                    {session.workout.name}
                    <span className="ml-2 text-sm font-normal text-muted">
                      {session.workout.focus}
                    </span>
                  </p>
                  <p className="text-xs text-muted">
                    {formatDate(session.date)} · {formatWeekday(session.date)} ·{" "}
                    {plural(session.exerciseCount, "exercício", "exercícios")} ·{" "}
                    {plural(session.setCount, "série", "séries")}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-1">
                  {session.status === "IN_PROGRESS" ? (
                    <Badge className="bg-accent/10 text-accent ring-accent/25">
                      em andamento
                    </Badge>
                  ) : null}
                  {session.increases > 0 ? (
                    <Badge className="bg-emerald-500/12 text-emerald-700 ring-emerald-600/25 dark:text-emerald-300">
                      🟢 {session.increases}
                    </Badge>
                  ) : null}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
