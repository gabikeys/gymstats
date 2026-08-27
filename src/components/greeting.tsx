"use client";

import { useSyncExternalStore } from "react";

function greetingFor(hour: number): string {
  if (hour < 12) return "Bom dia";
  if (hour < 18) return "Boa tarde";
  return "Boa noite";
}

/** Nunca muda durante a visita: não há nada a que assinar. */
const subscribe = () => () => {};

/**
 * A saudação depende da hora do usuário, não do servidor. No HTML do servidor
 * sai um texto neutro e o cliente assume a partir da hidratação.
 */
export function Greeting() {
  const greeting = useSyncExternalStore(
    subscribe,
    () => greetingFor(new Date().getHours()),
    () => "Olá",
  );

  return <>{greeting}</>;
}
