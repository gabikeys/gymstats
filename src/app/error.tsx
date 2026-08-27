"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export default function ErrorBoundary({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const isDatabaseError = /DATABASE_URL|connect|ECONNREFUSED|prisma/i.test(
    error.message,
  );

  return (
    <main className="pt-10">
      <Card className="space-y-3">
        <h1 className="text-lg font-semibold">Algo deu errado</h1>
        <p className="text-sm text-muted">
          {isDatabaseError
            ? "Não foi possível falar com o banco de dados. Confira a variável DATABASE_URL e se o Postgres está no ar (npx prisma dev)."
            : "Ocorreu um erro inesperado ao carregar esta tela."}
        </p>
        {error.digest ? (
          <p className="text-xs text-muted">Código: {error.digest}</p>
        ) : null}
        <Button onClick={reset} className="w-full">
          Tentar de novo
        </Button>
      </Card>
    </main>
  );
}
