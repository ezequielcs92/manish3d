import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { hasSupabaseEnv } from "@/lib/env";

const ADMIN_ROLES = new Set(["superadmin", "admin_operativo", "vendedor"]);

function canAccessAdminPath(role: string, pathname: string) {
  if (role === "superadmin") return true;

  if (pathname.startsWith("/admin/finanzas")) {
    return role === "admin_operativo";
  }

  if (
    pathname.startsWith("/admin/productos") ||
    pathname.startsWith("/admin/produccion") ||
    pathname.startsWith("/admin/mayoristas") ||
    pathname.startsWith("/admin/analiticas")
  ) {
    return role === "admin_operativo";
  }

  return ADMIN_ROLES.has(role);
}

/**
 * Renueva la sesión de Supabase. Con `rewriteTo` (el catálogo mayorista en su
 * subdominio) responde con esa reescritura y no aplica los controles de
 * /cuenta ni /admin, que son del sitio principal.
 */
export async function updateSession(request: NextRequest, rewriteTo?: URL) {
  const seguir = () => (rewriteTo ? NextResponse.rewrite(rewriteTo, { request }) : NextResponse.next({ request }));

  if (!hasSupabaseEnv()) {
    return seguir();
  }

  let response = seguir();

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = seguir();
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (rewriteTo) return response;

  // El perfil es de cualquier cliente logueado, sin exigir rol interno.
  if (request.nextUrl.pathname.startsWith("/cuenta") && !user) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = "/login";
    redirectUrl.searchParams.set("redirect", request.nextUrl.pathname);
    return NextResponse.redirect(redirectUrl);
  }

  if (request.nextUrl.pathname.startsWith("/admin")) {
    if (!user) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/login";
      redirectUrl.searchParams.set("redirect", request.nextUrl.pathname);
      return NextResponse.redirect(redirectUrl);
    }

    const { data: profile } = await supabase
      .from("users")
      .select("role")
      .eq("id", user.id)
      .single();

    if (!profile || !canAccessAdminPath(profile.role, request.nextUrl.pathname)) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = "/";
      return NextResponse.redirect(redirectUrl);
    }
  }

  return response;
}
