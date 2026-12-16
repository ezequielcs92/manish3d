"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { ConsentBanner } from "./consent-banner";
import { NO_TRACK_KEY, track } from "@/lib/analytics/track";

/** Registra las páginas vistas y los clics a WhatsApp e Instagram de todo el sitio. */
export function Tracker() {
  const pathname = usePathname();
  const linea = useSearchParams().get("linea");

  useEffect(() => {
    // Quien entra al panel es del equipo: su navegador deja de contar.
    if (pathname.startsWith("/admin")) {
      localStorage.setItem(NO_TRACK_KEY, "1");
      return;
    }
    track("page_view");
  }, [pathname, linea]);

  useEffect(() => {
    function alHacerClic(evento: MouseEvent) {
      const link = (evento.target as Element).closest?.("a[href]");
      const href = link?.getAttribute("href") ?? "";
      const slug = link?.getAttribute("data-product-slug") ?? undefined;
      if (href.includes("wa.me/")) track("whatsapp_click", slug);
      else if (href.includes("instagram.com/")) track("instagram_click");
    }
    document.addEventListener("click", alHacerClic, true);
    return () => document.removeEventListener("click", alHacerClic, true);
  }, []);

  return <ConsentBanner oculto={pathname.startsWith("/admin")} />;
}
