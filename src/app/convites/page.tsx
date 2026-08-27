import { headers } from "next/headers";
import { notFound } from "next/navigation";

import { InviteManager, type InviteView } from "@/components/invite-manager";
import { PageHeader } from "@/components/page-header";
import { requireUser } from "@/server/auth";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

/** Monta a URL pública a partir do host da requisição. */
async function baseUrl(): Promise<string> {
  const headerList = await headers();
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host");
  const protocol = headerList.get("x-forwarded-proto") ?? "http";
  return host ? `${protocol}://${host}` : "";
}

export default async function InvitesPage() {
  const user = await requireUser();
  // Quem não é dono nem descobre que a página existe.
  if (!user.isOwner) notFound();

  const [records, url] = await Promise.all([
    prisma.invite.findMany({
      orderBy: { createdAt: "desc" },
      include: { usedBy: { select: { name: true, email: true } } },
    }),
    baseUrl(),
  ]);

  const invites: InviteView[] = records.map((invite) => ({
    id: invite.id,
    token: invite.token,
    label: invite.label,
    createdAt: invite.createdAt,
    usedAt: invite.usedAt,
    usedByName: invite.usedBy?.name ?? null,
    usedByEmail: invite.usedBy?.email ?? null,
    revokedAt: invite.revokedAt,
    expiresAt: invite.expiresAt,
  }));

  return (
    <main>
      <PageHeader
        backHref="/conta"
        title="Convites"
        subtitle="Cada link cria uma conta e vale uma vez só."
      />
      <InviteManager invites={invites} baseUrl={url} />
    </main>
  );
}
