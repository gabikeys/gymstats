import { NextResponse, type NextRequest } from "next/server";

import { SESSION_COOKIE, isPublicRoute } from "@/lib/auth";

/**
 * O middleware roda no Edge e não fala com o banco: ele só checa se existe um
 * cookie de sessão. A validação real (token, validade, usuário) acontece em
 * `requireUser()`, no servidor — este aqui é só para evitar carregar a página
 * inteira de quem nem cookie tem.
 */
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (isPublicRoute(pathname)) return NextResponse.next();
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const url = request.nextUrl.clone();
  url.pathname = "/entrar";
  url.search = "";
  const destination = pathname + search;
  if (destination !== "/") url.searchParams.set("destino", destination);
  return NextResponse.redirect(url);
}

export const config = {
  matcher: [
    /*
     * Tudo, menos assets do Next e arquivos estáticos.
     * As rotas públicas são filtradas por `isPublicRoute`, para manter a
     * lista num lugar só.
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
