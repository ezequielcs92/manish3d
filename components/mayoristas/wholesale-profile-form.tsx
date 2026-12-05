"use client";

import { useActionState } from "react";
import type { WholesaleAccount } from "@/lib/mayoristas/catalog";
import { saveWholesaleProfile, type WholesaleProfileState } from "@/lib/mayoristas/account-actions";

const campo =
  "mt-1.5 w-full rounded-lg border border-white/15 bg-[#111013] px-4 py-3 text-sm text-white outline-none transition placeholder:text-[#77727c] focus:border-[#a772ca]";
const etiqueta = "block text-xs font-bold uppercase tracking-[0.14em] text-[#8f8b94]";

const CAMPOS: { name: keyof WholesaleAccount; label: string; required?: boolean; placeholder?: string; type?: string; wide?: boolean }[] = [
  { name: "store_name", label: "Nombre de la tienda", required: true },
  { name: "contact_name", label: "Tu nombre", required: true },
  { name: "phone", label: "Teléfono / WhatsApp", required: true, type: "tel" },
  { name: "tax_id", label: "CUIT", placeholder: "Opcional" },
  { name: "city", label: "Ciudad", required: true },
  { name: "province", label: "Provincia" },
  { name: "postal_code", label: "Código postal" },
  { name: "address", label: "Dirección de envío", wide: true },
];

export function WholesaleProfileForm({ account }: { account: WholesaleAccount | null }) {
  const [state, formAction, guardando] = useActionState<WholesaleProfileState, FormData>(saveWholesaleProfile, {});

  return (
    <form action={formAction} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        {CAMPOS.map((campoDef) => (
          <label key={campoDef.name} className={`${etiqueta} ${campoDef.wide ? "sm:col-span-2" : ""}`}>
            {campoDef.label}
            {campoDef.required ? " *" : ""}
            <input
              name={campoDef.name}
              type={campoDef.type ?? "text"}
              required={campoDef.required}
              placeholder={campoDef.placeholder}
              defaultValue={(account?.[campoDef.name] as string | null) ?? ""}
              className={campo}
            />
          </label>
        ))}
      </div>
      {state.error ? (
        <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-300">{state.error}</p>
      ) : null}
      {state.ok ? (
        <p className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300">
          Datos guardados.
        </p>
      ) : null}
      <button
        disabled={guardando}
        className="rounded-lg bg-[#6f2fa3] px-6 py-3 text-sm font-bold transition hover:bg-[#8544b5] disabled:opacity-60"
      >
        {guardando ? "Guardando…" : account ? "Guardar cambios" : "Enviar datos para aprobación"}
      </button>
    </form>
  );
}
