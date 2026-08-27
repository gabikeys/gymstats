"use server";

import { cookies } from "next/headers";

import {
  AUTH_COOKIE,
  AUTH_MAX_AGE,
  configuredPin,
  pinToken,
  safeEqual,
} from "@/lib/auth";

import { fail, type ActionResult } from "./schemas";

/** Confere o PIN e libera o acesso gravando o cookie. */
export async function signIn(pin: string): Promise<ActionResult> {
  const expected = configuredPin();
  if (!expected) return { ok: true, data: undefined };

  const informed = pin.trim();
  if (!informed) return fail("Digite o código de acesso");
  if (!safeEqual(informed, expected)) return fail("Código incorreto");

  const store = await cookies();
  store.set(AUTH_COOKIE, await pinToken(expected), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: AUTH_MAX_AGE,
    path: "/",
  });

  return { ok: true, data: undefined };
}

export async function signOut(): Promise<ActionResult> {
  const store = await cookies();
  store.delete(AUTH_COOKIE);
  return { ok: true, data: undefined };
}
