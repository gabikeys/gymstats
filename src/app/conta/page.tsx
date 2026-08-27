import { ChangePasswordForm } from "@/components/change-password-form";
import { PageHeader } from "@/components/page-header";
import { SignOutButton } from "@/components/sign-out-button";
import { ButtonLink } from "@/components/ui/button";
import { Card, SectionTitle } from "@/components/ui/card";
import { requireUser } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const user = await requireUser();

  return (
    <main>
      <PageHeader backHref="/" title="Sua conta" />

      <Card className="space-y-1">
        <p className="text-lg font-semibold">{user.name ?? "Sem nome"}</p>
        <p className="text-sm text-muted">{user.email}</p>
        {user.isOwner ? (
          <p className="text-xs text-muted">Você administra este app.</p>
        ) : null}
      </Card>

      {user.isOwner ? (
        <section className="mt-6 space-y-3">
          <SectionTitle>Administração</SectionTitle>
          <ButtonLink href="/convites" variant="outline" className="w-full">
            Convidar alguém
          </ButtonLink>
        </section>
      ) : null}

      <section className="mt-6 space-y-3">
        <SectionTitle>Senha</SectionTitle>
        <Card>
          <ChangePasswordForm />
        </Card>
        <p className="px-1 text-xs text-muted">
          Ainda não existe recuperação por e-mail: se esquecer a senha, peça a
          quem administra o app para recriar sua conta.
        </p>
      </section>

      <section className="mt-6 space-y-3">
        <SectionTitle>Sessão</SectionTitle>
        <SignOutButton />
      </section>
    </main>
  );
}
