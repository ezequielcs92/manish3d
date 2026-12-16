import type { AnalyticsEvent } from "./events";
import { sendToGoogle } from "./google";

/**
 * Registro anónimo de lo que se hace en la tienda. No manda datos personales:
 * un identificador al azar del navegador, la página y desde dónde llegó.
 */

export const NO_TRACK_KEY = "manish3d.analytics.off";
const VISITOR_KEY = "manish3d.analytics.visitor";
const SESSION_KEY = "manish3d.analytics.session";
const SOURCE_KEY = "manish3d.analytics.source";

function guardado(storage: Storage, key: string, crear: () => string) {
  let valor = storage.getItem(key);
  if (!valor) {
    valor = crear();
    storage.setItem(key, valor);
  }
  return valor;
}

/** De dónde vino la visita: utm_source, o el sitio anterior. Se fija al entrar. */
function origen() {
  const utm = new URLSearchParams(window.location.search).get("utm_source");
  if (utm) return utm.toLowerCase();
  if (!document.referrer) return "directo";
  const host = new URL(document.referrer).hostname.replace(/^www\./, "");
  if (host === window.location.hostname.replace(/^www\./, "")) return "directo";
  if (host.includes("instagram")) return "instagram";
  if (host.includes("google")) return "google";
  if (host.includes("facebook")) return "facebook";
  if (host.includes("whatsapp") || host === "wa.me") return "whatsapp";
  return host;
}

export function track(event: AnalyticsEvent, productSlug?: string) {
  try {
    const { hostname, pathname, search } = window.location;
    // En local se usa la base real: no ensuciarla. Los equipos del panel quedan afuera.
    if (hostname.endsWith("localhost") || hostname === "127.0.0.1") return;
    if (localStorage.getItem(NO_TRACK_KEY) || navigator.webdriver || pathname.startsWith("/admin")) return;

    const linea = new URLSearchParams(search).get("linea");
    let path = hostname.startsWith("mayoristas.") ? `/mayoristas${pathname === "/" ? "" : pathname}` : pathname;
    if (path === "/tienda" && linea) path = `/tienda?linea=${linea}`;

    const slug = productSlug ?? pathname.match(/^\/producto\/([^/]+)/)?.[1];
    sendToGoogle(event, path, slug);

    navigator.sendBeacon(
      "/api/track",
      JSON.stringify({
        event,
        path,
        productSlug: slug,
        visitorId: guardado(localStorage, VISITOR_KEY, () => crypto.randomUUID()),
        sessionId: guardado(sessionStorage, SESSION_KEY, () => crypto.randomUUID()),
        source: guardado(sessionStorage, SOURCE_KEY, origen),
        device: window.matchMedia("(max-width: 767px)").matches ? "celular" : "computadora",
      }),
    );
  } catch {
    // Sin almacenamiento o sin beacon: la tienda tiene que seguir funcionando igual.
  }
}
