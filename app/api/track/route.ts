import { analyticsEvents, type AnalyticsEvent } from "@/lib/analytics/events";
import { hasSupabaseEnv } from "@/lib/env";
import { createAdminClient } from "@/lib/supabase/admin";

const ID = /^[0-9a-f-]{36}$/i;
const BOTS = /bot|crawl|spider|preview|lighthouse|headless|facebookexternalhit/i;

const texto = (valor: unknown, max: number) => (typeof valor === "string" && valor.length > 0 && valor.length <= max ? valor : null);

/** Siempre responde 204: la medición nunca tiene que romper ni frenar la tienda. */
export async function POST(request: Request) {
  const listo = new Response(null, { status: 204 });
  if (!hasSupabaseEnv() || !process.env.SUPABASE_SERVICE_ROLE_KEY) return listo;
  if (BOTS.test(request.headers.get("user-agent") ?? "")) return listo;

  try {
    const crudo = await request.text();
    if (crudo.length > 2000) return listo;
    const cuerpo = JSON.parse(crudo);

    const path = texto(cuerpo.path, 200);
    const visitante = texto(cuerpo.visitorId, 36);
    const sesion = texto(cuerpo.sessionId, 36);
    if (!analyticsEvents.includes(cuerpo.event) || !path?.startsWith("/") || !ID.test(visitante ?? "") || !ID.test(sesion ?? "")) {
      return listo;
    }

    const { error } = await createAdminClient()
      .from("analytics_events")
      .insert({
        event: cuerpo.event as AnalyticsEvent,
        path,
        visitor_id: visitante,
        session_id: sesion,
        product_slug: texto(cuerpo.productSlug, 150),
        source: texto(cuerpo.source, 80) ?? "directo",
        device: cuerpo.device === "celular" ? "celular" : "computadora",
      });
    if (error) console.error("analytics:", error.message);
  } catch {
    // Cuerpo mal formado: se descarta.
  }

  return listo;
}
