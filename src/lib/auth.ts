/**
 * Trava de acesso por PIN.
 *
 * O app é single-user e não tem contas. Publicado na internet, ele precisa de
 * alguma porta trancada — este é o cadeado mais simples que resolve: um código
 * que só você sabe, guardado numa variável de ambiente (nunca no código).
 *
 * Usa apenas Web Crypto, disponível tanto no middleware (Edge) quanto no Node.
 */

export const AUTH_COOKIE = "gymstats-auth";

/** Um ano: ninguém quer digitar PIN no meio da série. */
export const AUTH_MAX_AGE = 60 * 60 * 24 * 365;

/** O PIN configurado. `null` = app aberto (padrão em desenvolvimento). */
export function configuredPin(): string | null {
  const pin = process.env.GYMSTATS_PIN?.trim();
  return pin ? pin : null;
}

/**
 * Valor guardado no cookie: o hash do PIN, não o PIN.
 * Se alguém ler o cookie, não descobre o código que você digita.
 */
export async function pinToken(pin: string): Promise<string> {
  const data = new TextEncoder().encode(`gymstats:${pin}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

/** Comparação de tempo constante — não vaza o PIN caractere a caractere. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}
