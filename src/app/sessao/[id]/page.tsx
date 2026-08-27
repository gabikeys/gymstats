import { notFound } from "next/navigation";

import { PageHeader } from "@/components/page-header";
import { SessionRunner } from "@/components/session-runner";
import { formatWeekday } from "@/lib/format";
import { getSessionBoard } from "@/server/queries/sessions";

export const dynamic = "force-dynamic";

export default async function SessionPage({ params }: PageProps<"/sessao/[id]">) {
  const { id } = await params;
  const board = await getSessionBoard(id);
  if (!board) notFound();

  return (
    <main>
      <PageHeader
        backHref="/"
        eyebrow={board.workout.name}
        title={board.workout.focus}
        subtitle={formatWeekday(board.date)}
      />
      <SessionRunner board={board} />
    </main>
  );
}
