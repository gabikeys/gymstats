import { redirect } from "next/navigation";

import { SignInForm } from "@/components/auth-forms";
import { Card } from "@/components/ui/card";
import { safeDestination } from "@/lib/auth";
import { getCurrentUser } from "@/server/auth";

export const dynamic = "force-dynamic";

export default async function SignInPage({
  searchParams,
}: PageProps<"/entrar">) {
  if (await getCurrentUser()) redirect("/");

  const { destino } = await searchParams;
  const destination = safeDestination(
    Array.isArray(destino) ? destino[0] : destino,
  );

  return (
    <main className="flex min-h-[70dvh] flex-col justify-center">
      <div className="mb-6 text-center">
        <p className="text-xs font-semibold uppercase tracking-widest text-muted">
          Gymstats
        </p>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight">
          Entrar na sua conta
        </h1>
        <p className="mt-1 text-sm text-muted">
          Seus treinos, suas cargas, sua progressão.
        </p>
      </div>

      <Card>
        <SignInForm destination={destination} />
      </Card>

      <p className="mt-4 px-2 text-center text-xs text-muted">
        O cadastro é só por convite. Peça um link a quem administra o app.
      </p>
    </main>
  );
}
