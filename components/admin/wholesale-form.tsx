"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveWholesaleProduct, type WholesaleFormState } from "@/lib/admin/wholesale-actions";
import { slugify } from "@/lib/admin/slug";
import { money, wholesaleCategories, type WholesaleProduct } from "@/lib/mayoristas/catalog";
import { PhotoGallery } from "./photo-gallery";

const campo =
  "w-full rounded-xl border border-[#441a66]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#8a62ab] focus:ring-2 focus:ring-[#8a62ab]/25";
const etiqueta = "mb-1.5 block text-sm font-bold text-[#10091b]";
const tarjeta = "rounded-2xl border border-[#441a66]/8 bg-white p-6 shadow-[0_10px_30px_rgba(16,9,27,0.05)]";

type Fila = { key: number; min: string; price: string };

export function WholesaleForm({ product }: { product?: WholesaleProduct }) {
  const [state, formAction, guardando] = useActionState<WholesaleFormState, FormData>(saveWholesaleProduct, {});
  const [name, setName] = useState(product?.name ?? "");
  const [subiendo, setSubiendo] = useState(false);
  const [filas, setFilas] = useState<Fila[]>(() => {
    const tiers = product?.price_tiers ?? [];
    return tiers.length
      ? tiers.map((tier, index) => ({ key: index, min: String(tier.min), price: String(tier.price) }))
      : [{ key: 0, min: "1", price: "" }];
  });

  function cambiar(key: number, campoFila: "min" | "price", valor: string) {
    setFilas((actuales) => actuales.map((fila) => (fila.key === key ? { ...fila, [campoFila]: valor } : fila)));
  }

  return (
    <form action={formAction}>
      {product ? <input type="hidden" name="id" value={product.id} /> : null}

      {state.error ? (
        <p className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{state.error}</p>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[1.3fr_1fr]">
        <div className="space-y-6">
          <section className={tarjeta}>
            <h2 className="text-lg font-black">Datos del producto</h2>
            <div className="mt-5 space-y-5">
              <div>
                <label htmlFor="name" className={etiqueta}>
                  Nombre
                </label>
                <input
                  id="name"
                  name="name"
                  required
                  value={name}
                  onChange={(evento) => setName(evento.target.value)}
                  placeholder="Ej: Torre de dados"
                  className={campo}
                />
              </div>
              <div>
                <label htmlFor="description" className={etiqueta}>
                  Descripción
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  defaultValue={product?.description ?? ""}
                  placeholder="Medidas, materiales, colores disponibles, para qué juegos sirve."
                  className={`${campo} resize-y`}
                />
              </div>
            </div>
          </section>

          <section className={tarjeta}>
            <h2 className="text-lg font-black">Precios por cantidad</h2>
            <p className="mt-1 text-sm text-[#6b6472]">
              Cada escala vale desde esa cantidad en adelante. La primera fija el mínimo que se puede pedir.
            </p>

            <div className="mt-5 space-y-3">
              <div className="grid grid-cols-[1fr_1fr_auto] gap-3 text-xs font-bold uppercase tracking-wider text-[#8b8490]">
                <span>Desde (unidades)</span>
                <span>Precio por unidad ($)</span>
                <span className="w-9" />
              </div>
              {filas.map((fila, index) => (
                <div key={fila.key} className="grid grid-cols-[1fr_1fr_auto] items-center gap-3">
                  <input
                    name="tier_min"
                    type="number"
                    min={1}
                    step={1}
                    value={fila.min}
                    onChange={(evento) => cambiar(fila.key, "min", evento.target.value)}
                    aria-label={`Cantidad mínima de la escala ${index + 1}`}
                    className={campo}
                  />
                  <input
                    name="tier_price"
                    type="number"
                    min={1}
                    step="0.01"
                    value={fila.price}
                    onChange={(evento) => cambiar(fila.key, "price", evento.target.value)}
                    aria-label={`Precio de la escala ${index + 1}`}
                    placeholder="0"
                    className={campo}
                  />
                  <button
                    type="button"
                    onClick={() => setFilas((actuales) => actuales.filter((item) => item.key !== fila.key))}
                    disabled={filas.length === 1}
                    aria-label="Quitar escala"
                    className="flex size-9 items-center justify-center rounded-lg text-lg font-bold text-[#c0392b] transition hover:bg-[#fdecec] disabled:opacity-30"
                  >
                    ×
                  </button>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  setFilas((actuales) => {
                    const ultimo = Number(actuales.at(-1)?.min) || 0;
                    return [...actuales, { key: Date.now(), min: String(ultimo ? ultimo * 2 + 2 : 1), price: "" }];
                  })
                }
                className="text-sm font-bold text-[#6f2fa3]"
              >
                + Agregar escala
              </button>
            </div>

            {filas.some((fila) => Number(fila.price) > 0) ? (
              <p className="mt-4 rounded-xl bg-[#f1ebf6] px-4 py-3 text-sm text-[#6f2fa3]">
                Así se ve:{" "}
                {[...filas]
                  .filter((fila) => Number(fila.min) >= 1 && Number(fila.price) > 0)
                  .sort((a, b) => Number(a.min) - Number(b.min))
                  .map((fila) => `desde ${fila.min} u. ${money(Number(fila.price))}`)
                  .join(" · ")}
              </p>
            ) : null}
          </section>
        </div>

        <div className="space-y-6">
          <section className={tarjeta}>
            <h2 className="text-lg font-black">Publicación</h2>
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[#faf8fc] px-4 py-3">
              <span>
                <span className="block text-sm font-bold">Visible en el catálogo</span>
                <span className="text-xs text-[#6b6472]">Necesita al menos una escala de precio.</span>
              </span>
              <input name="active" type="checkbox" defaultChecked={product?.active ?? false} className="size-5 accent-[#6f2fa3]" />
            </label>

            <div className="mt-5 grid grid-cols-[1fr_7rem] gap-3">
              <div>
                <label htmlFor="category" className={etiqueta}>
                  Categoría
                </label>
                <select id="category" name="category" defaultValue={product?.category ?? "dados"} className={campo}>
                  {wholesaleCategories.map((category) => (
                    <option key={category.slug} value={category.slug}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="sort_order" className={etiqueta}>
                  Orden
                </label>
                <input id="sort_order" name="sort_order" type="number" step={1} defaultValue={product?.sort_order ?? 0} className={campo} />
              </div>
            </div>
            <p className="mt-1.5 text-xs text-[#8b8490]">Los de menor número aparecen primero.</p>
          </section>

          <section className={tarjeta}>
            <PhotoGallery
              initial={product?.images ?? []}
              folder={`mayoristas/${slugify(name) || "sin-nombre"}`}
              onUploadingChange={setSubiendo}
            />
          </section>
        </div>
      </div>

      <div className="sticky bottom-0 mt-8 flex items-center justify-end gap-3 border-t border-[#441a66]/10 bg-[#f5f3f7]/95 py-4 backdrop-blur">
        {subiendo ? <span className="mr-auto text-sm font-semibold text-[#6f2fa3]">Esperando que terminen de subir las fotos…</span> : null}
        <Link
          href="/admin/mayoristas"
          className="rounded-xl border border-[#441a66]/15 bg-white px-5 py-3 text-sm font-bold text-[#6b6472] transition hover:text-[#10091b]"
        >
          Cancelar
        </Link>
        <button
          disabled={guardando || subiendo}
          className="rounded-xl bg-[#6f2fa3] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_30px_rgba(111,47,163,0.3)] transition hover:bg-[#8544b5] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {guardando ? "Guardando…" : product ? "Guardar cambios" : "Crear producto"}
        </button>
      </div>
    </form>
  );
}
