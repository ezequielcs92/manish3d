"use client";

import { ORDER_STORAGE_KEY } from "@/lib/mayoristas/catalog";

/**
 * Carga en la lista los productos de un pedido anterior y vuelve al catálogo,
 * donde se ven con los precios y mínimos de hoy antes de enviarlo.
 */
export function RepeatOrderButton({ items }: { items: { product_id: string | null; quantity: number }[] }) {
  function repetir() {
    const quantities: Record<string, number> = {};
    for (const item of items) if (item.product_id) quantities[item.product_id] = (quantities[item.product_id] ?? 0) + item.quantity;
    try {
      const actual = JSON.parse(window.localStorage.getItem(ORDER_STORAGE_KEY) ?? "{}");
      window.localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify({ ...actual, quantities }));
    } catch {
      // Sin almacenamiento no se puede precargar: igual se vuelve al catálogo.
    }
    window.location.href = "/#pedido";
  }

  return (
    <button
      type="button"
      onClick={repetir}
      className="rounded-lg border border-[#a772ca]/50 px-4 py-2 text-sm font-bold text-[#d4b3ea] transition hover:bg-[#6f2fa3]/20"
    >
      Repetir pedido
    </button>
  );
}
