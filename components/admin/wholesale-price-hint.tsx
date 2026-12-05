import { money } from "@/lib/format";
import { RESELLER_MARGIN, WHOLESALE_COST_MULTIPLIER, wholesaleQuote } from "@/lib/calculadora/wholesale";

/** Precio mayorista calculado en vivo desde el precio final y el costo. */
export function WholesalePriceHint({ finalPrice, cost }: { finalPrice: number; cost: number }) {
  const mayorista = wholesaleQuote(finalPrice, cost);
  if (!mayorista) return null;
  return (
    <div className="rounded-xl bg-[#faf8fc] p-4">
      <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8a62ab]">Precio mayorista</p>
      <p className="mt-1 text-2xl font-black text-[#441a66]">{money(mayorista.price)}</p>
      <dl className="mt-2 space-y-1 text-sm text-[#6b6472]">
        <div className="flex justify-between">
          <dt>El revendedor gana vendiendo a {money(finalPrice)}</dt>
          <dd className="font-bold">
            {money(mayorista.resellerProfit)} ({mayorista.resellerMarginPercent}%)
          </dd>
        </div>
        <div className="flex justify-between">
          <dt>Vos ganás sobre el costo</dt>
          <dd className={`font-bold ${mayorista.ownProfit > 0 ? "text-emerald-700" : "text-red-700"}`}>
            {money(mayorista.ownProfit)} ({mayorista.ownMarginPercent}%)
          </dd>
        </div>
      </dl>
      <p className="mt-2 text-xs text-[#6b6472]">
        {Math.round(RESELLER_MARGIN * 100)}% menos que el precio final, sin bajar de costo × {WHOLESALE_COST_MULTIPLIER}.
      </p>
      {mayorista.tooLow ? (
        <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
          Con este precio final al revendedor le queda poco margen: para vender por mayor convendría subirlo.
        </p>
      ) : mayorista.atFloor ? (
        <p className="mt-2 text-xs font-semibold text-amber-800">Quedó en el piso de costo × {WHOLESALE_COST_MULTIPLIER}.</p>
      ) : null}
    </div>
  );
}
