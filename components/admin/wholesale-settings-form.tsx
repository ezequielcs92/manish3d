"use client";

import { useActionState } from "react";
import { saveWholesaleSettings, type WholesaleFormState } from "@/lib/admin/wholesale-actions";

const campo =
  "w-full rounded-xl border border-[#441a66]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#8a62ab] focus:ring-2 focus:ring-[#8a62ab]/25";
const etiqueta = "mb-1.5 block text-sm font-bold text-[#10091b]";

export function WholesaleSettingsForm({ minOrder, conditions }: { minOrder: number; conditions: string }) {
  const [state, formAction, guardando] = useActionState<WholesaleFormState, FormData>(saveWholesaleSettings, {});

  return (
    <form action={formAction} className="space-y-4">
      {state.error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{state.error}</p>
      ) : null}
      {state.ok ? <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">Condiciones guardadas.</p> : null}

      <div>
        <label htmlFor="min_order_total" className={etiqueta}>
          Pedido mínimo ($)
        </label>
        <input
          id="min_order_total"
          name="min_order_total"
          type="number"
          min={0}
          step="0.01"
          defaultValue={minOrder || ""}
          placeholder="0 = sin mínimo"
          className={campo}
        />
      </div>
      <div>
        <label htmlFor="conditions" className={etiqueta}>
          Condiciones
        </label>
        <textarea
          id="conditions"
          name="conditions"
          rows={4}
          defaultValue={conditions}
          placeholder="Plazos de fabricación, formas de pago, envíos…"
          className={`${campo} resize-y`}
        />
        <p className="mt-1.5 text-xs text-[#8b8490]">Se muestran arriba del catálogo.</p>
      </div>
      <button
        disabled={guardando}
        className="w-full rounded-xl bg-[#10091b] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#2a1840] disabled:opacity-60"
      >
        {guardando ? "Guardando…" : "Guardar condiciones"}
      </button>
    </form>
  );
}
