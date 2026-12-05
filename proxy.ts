import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

// El catálogo mayorista vive en mayoristas.manish3d.com (en local, mayoristas.localhost).
const WHOLESALE_PATH = "/mayoristas";

function isWholesaleHost(host: string | null) {
  return Boolean(host?.startsWith("mayoristas."));
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  if (isWholesaleHost(request.headers.get("host"))) {
    const url = request.nextUrl.clone();
    url.pathname = pathname === "/" ? WHOLESALE_PATH : `${WHOLESALE_PATH}${pathname}`;
    // Las tiendas tienen cuenta: la sesión se renueva también acá.
    const response = await updateSession(request, url);
    // Se comparte solo por link: que ningún buscador lo indexe.
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
    return response;
  }

  // Desde el dominio principal el catálogo mayorista no existe.
  if (pathname === WHOLESALE_PATH || pathname.startsWith(`${WHOLESALE_PATH}/`)) {
    return NextResponse.rewrite(new URL("/_no-existe", request.url));
  }

  return updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
