import { NextResponse, type NextRequest } from "next/server";

import { AUTH_COOKIE, configuredPin, pinToken, safeEqual } from "@/lib/auth";

/**
 * Sem GYMSTATS_PIN configurado o app fica aberto — é o comportamento em
 * desenvolvimento. Em produção, defina a variável e tudo passa pela trava.
 */
export async function middleware(request: NextRequest) {
  const pin = configuredPin();
  if (!pin) return NextResponse.next();

  const cookie = request.cookies.get(AUTH_COOKIE)?.value;
  if (cookie && safeEqual(cookie, await pinToken(pin))) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = "";
  const destination = request.nextUrl.pathname + request.nextUrl.search;
  if (destination !== "/") url.searchParams.set("destino", destination);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    /*
     * Tudo, menos:
     * - /entrar (a própria tela de destravar)
     * - assets do Next e arquivos estáticos
     */
    "/((?!entrar|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
