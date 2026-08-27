"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { signIn } from "@/server/actions/auth";

export function PinForm({ destination }: { destination: string }) {
  const router = useRouter();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    setError(null);
    startTransition(async () => {
      const result = await signIn(pin);
      if (result.ok) {
        router.replace(destination);
        router.refresh();
      } else {
        setError(result.error);
        setPin("");
      }
    });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <Field label="Código de acesso" htmlFor="pin">
        <Input
          id="pin"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          autoFocus
          value={pin}
          onChange={(event) => setPin(event.target.value)}
          placeholder="••••••"
          className="tnum text-center text-xl tracking-[0.3em]"
        />
      </Field>

      {error ? (
        <p role="alert" className="text-sm text-rose-500">
          {error}
        </p>
      ) : null}

      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Verificando…" : "Entrar"}
      </Button>
    </form>
  );
}
