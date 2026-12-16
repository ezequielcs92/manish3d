import type { AnalyticsEvent } from "./events";

/**
 * Google Analytics 4, solo si está cargado NEXT_PUBLIC_GA_ID. Es lo que después
 * se conecta con Google Ads; el detalle por producto sale del registro propio.
 */
const GA_ID = process.env.NEXT_PUBLIC_GA_ID;
export const CONSENT_KEY = "manish3d.analytics.consent";

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function cargar(id: string) {
  if (window.gtag) return;
  window.dataLayer = window.dataLayer ?? [];
  // gtag exige el objeto `arguments`, no un array.
  window.gtag = function gtag() {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer!.push(arguments);
  };
  window.gtag("js", new Date());
  // La primera vista y los cambios de página los mide GA solo (medición mejorada).
  window.gtag("config", id);
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
  document.head.appendChild(script);
}

/** El visitante aceptó el aviso: carga Google desde esta misma página. */
export function grantConsent() {
  localStorage.setItem(CONSENT_KEY, "si");
  if (GA_ID && !window.location.hostname.endsWith("localhost")) cargar(GA_ID);
}

/** Traduce nuestros eventos a los nombres que Google Analytics y Ads reconocen. */
export function sendToGoogle(event: AnalyticsEvent, path: string, productSlug?: string) {
  if (!GA_ID || localStorage.getItem(CONSENT_KEY) !== "si") return;
  cargar(GA_ID);
  const items = productSlug ? { items: [{ item_id: productSlug }] } : {};

  if (event === "page_view") {
    if (productSlug) window.gtag!("event", "view_item", items);
    if (path === "/checkout") window.gtag!("event", "begin_checkout");
    return;
  }

  // Un pedido creado todavía no está pagado: no se informa como "purchase".
  const nombre = { add_to_cart: "add_to_cart", whatsapp_click: "generate_lead", instagram_click: "instagram_click", order_created: "order_created" }[event];
  window.gtag!("event", nombre, items);
}
