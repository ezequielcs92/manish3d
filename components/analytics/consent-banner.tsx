"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { CONSENT_KEY, grantConsent } from "@/lib/analytics/google";

const EVENTO = "manish3d-consent";

function suscribir(avisar: () => void) {
  window.addEventListener(EVENTO, avisar);
  return () => window.removeEventListener(EVENTO, avisar);
}

/** Aviso para Google Analytics. Solo aparece si hay un ID configurado y todavía no se eligió. */
export function ConsentBanner({ oculto }: { oculto: boolean }) {
  const pendiente = useSyncExternalStore(suscribir, () => !localStorage.getItem(CONSENT_KEY), () => false);

  if (!process.env.NEXT_PUBLIC_GA_ID || oculto || !pendiente) return null;

  const elegir = (acepta: boolean) => {
    if (acepta) grantConsent();
    else localStorage.setItem(CONSENT_KEY, "no");
    window.dispatchEvent(new Event(EVENTO));
  };

  return (
    <div role="dialog" aria-label="Cookies de medición" className="fixed inset-x-3 bottom-3 z-50 mx-auto max-w-xl rounded-2xl border border-white/15 bg-[#18161a] p-4 text-sm text-[#cfccd3] shadow-2xl">
      <p>
        Usamos Google Analytics para saber qué funciona en la tienda. Solo se activa si aceptás.{" "}
        <Link href="/cookies" className="font-bold text-white underline underline-offset-4">Más información</Link>
      </p>
      <div className="mt-3 flex justify-end gap-2">
        <button type="button" onClick={() => elegir(false)} className="rounded-lg border border-white/20 px-4 py-2 font-bold text-white">Rechazar</button>
        <button type="button" onClick={() => elegir(true)} className="rounded-lg bg-[#6f2fa3] px-4 py-2 font-bold text-white">Aceptar</button>
      </div>
    </div>
  );
}
