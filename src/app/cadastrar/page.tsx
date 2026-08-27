import { redirect } from "next/navigation";

import { SignUpForm } from "@/components/auth-forms";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getCurrentUser } from "@/server/auth";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

/** Estado do convite: só um token válido abre o formulário. */
async function checkInvite(token: string | undefined) {
  if (!token) return { ok: false as const, reason: "Convite ausente." };

  const invite = await prisma.invite.findUnique({
    where: { token },
    select: { usedById: true, revokedAt: true, expiresAt: true, label: true },
  });

  if (!invite) return { ok: false as const, reason: "Convite inválido." };
  if (invite.usedById) {
    return { ok: false as const, reason: "Este convite já foi usado." };
  }
  if (invite.revokedAt) {
    return { ok: false as const, reason: "Este convite foi cancelado." };
  }
  if (invite.expiresAt && invite.expiresAt.getTime() < Date.now()) {
    return { ok: false as const, reason: "Este convite expirou." };
  }
  return { ok: true as const, label: invite.label };
}

export default async function SignUpPage({
  searchParams,
}: PageProps<"/cadastrar">) {
  if (await getCurrentUser()) redirect("/");

  const { convite } = await searchParams;
  const token = Array.isArray(convite) ? convite[0] : convite;
  const invite = await checkInvite(token);

  return (
    <main className="flex min-h-[70dvh] flex-col justify-center">
      <div className="mb-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">
          Gymstats
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          {invite.ok ? "Criar sua conta" : "Convite não aceito"}
        </h1>
        <p className="mt-1 text-sm text-muted">
          {invite.ok
            ? "Você entra já com os treinos montados, prontos para você definir as cargas."
            : "O cadastro no Gymstats é só por convite."}
        </p>
      </div>

      <Card>
        {invite.ok ? (
          <SignUpForm invite={token as string} />
        ) : (
          <div className="space-y-3 text-center">
            <p className="text-sm text-rose-500">{invite.reason}</p>
            <p className="text-sm text-muted">
              Peça um link novo a quem administra o app.
            </p>
            <ButtonLink href="/entrar" variant="outline" className="w-full">
              Já tenho conta
            </ButtonLink>
          </div>
        )}
      </Card>
    </main>
  );
}
