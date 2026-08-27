import { redirect } from "next/navigation";

import { Card } from "@/components/ui/card";
import { configuredPin } from "@/lib/auth";

import { PinForm } from "./pin-form";

export const dynamic = "force-dynamic";

/** Aceita apenas caminhos internos — nunca redireciona para fora do app. */
function safeDestination(value: string | undefined): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}

export default async function SignInPage({
  searchParams,
}: PageProps<"/entrar">) {
  if (!configuredPin()) redirect("/");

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
          Acesso restrito
        </h1>
        <p className="mt-1 text-sm text-muted">
          Digite seu código para abrir os treinos.
        </p>
      </div>

      <Card>
        <PinForm destination={destination} />
      </Card>
    </main>
  );
}
