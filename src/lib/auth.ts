/**
 * Constantes de sessão compartilhadas entre o middleware (Edge) e o servidor.
 *
 * Este arquivo precisa rodar no Edge, então não pode importar `node:crypto`
 * nem o Prisma. A verificação de verdade acontece em `src/server/auth.ts`.
 */

export const SESSION_COOKIE = "gymstats-session";

/** 30 dias: longo o bastante para não pedir senha toda semana na academia. */
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/** Rotas que qualquer visitante alcança sem estar logado. */
export const PUBLIC_ROUTES = ["/entrar", "/cadastrar"];

export function isPublicRoute(pathname: string): boolean {
  return PUBLIC_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
}

/** Aceita apenas caminhos internos — nunca redireciona para fora do app. */
export function safeDestination(value: string | undefined | null): string {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/";
  return value;
}
