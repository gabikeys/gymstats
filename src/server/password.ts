import {
  randomBytes,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

/**
 * Hash de senha com scrypt da biblioteca padrão do Node — sem dependência
 * externa para quebrar em atualização.
 *
 * Fica isolado de `auth.ts` de propósito: este arquivo não importa
 * `next/headers` nem o Prisma, então o seed (que roda fora do Next) usa
 * exatamente a mesma função que o app.
 */

const scrypt = promisify(scryptCallback) as (
  password: string,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number },
) => Promise<Buffer>;

/** Custo adequado para 2026; pesado para quem ataca, leve para o servidor. */
const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

/**
 * Formato `scrypt$N$r$p$salt$hash`. Os parâmetros viajam junto, então dá para
 * endurecer o custo no futuro sem invalidar as senhas já cadastradas.
 */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = await scrypt(password, salt, SCRYPT.keylen, SCRYPT);
  return [
    "scrypt",
    SCRYPT.N,
    SCRYPT.r,
    SCRYPT.p,
    salt.toString("hex"),
    derived.toString("hex"),
  ].join("$");
}

export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const parts = stored.split("$");
  if (parts.length !== 6 || parts[0] !== "scrypt") return false;

  const [, n, r, p, saltHex, hashHex] = parts;
  const expected = Buffer.from(hashHex, "hex");
  if (expected.length === 0) return false;

  const derived = await scrypt(
    password,
    Buffer.from(saltHex, "hex"),
    expected.length,
    { N: Number(n), r: Number(r), p: Number(p) },
  );

  return derived.length === expected.length && timingSafeEqual(derived, expected);
}
