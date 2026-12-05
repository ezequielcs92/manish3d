"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { saveProduct, type ProductFormState } from "@/lib/admin/product-actions";
import { slugify } from "@/lib/admin/slug";
import { formatDuration } from "@/lib/makerworld/import";
import { productLines } from "@/lib/store/lines";
import { PhotoGallery } from "./photo-gallery";
import { WholesalePriceHint } from "./wholesale-price-hint";

export type AdminProduct = {
  id: string;
  name: string;
  slug: string;
  line: string;
  extra_lines: string[] | null;
  description: string | null;
  price: number | null;
  cost: number | null;
  stock: number | null;
  weight_grams: number | null;
  images: string[] | null;
  active: boolean;
  wholesale_price?: number | null;
  wholesale_price_manual?: boolean;
  wholesale_min_qty?: number | null;
};

const campo =
  "w-full rounded-xl border border-[#441a66]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#8a62ab] focus:ring-2 focus:ring-[#8a62ab]/25";
const etiqueta = "mb-1.5 block text-sm font-bold text-[#10091b]";
const tarjeta = "rounded-2xl border border-[#441a66]/8 bg-white p-6 shadow-[0_10px_30px_rgba(16,9,27,0.05)]";

export type ProductDraft = Partial<Omit<AdminProduct, "id">>;

/** Link interno al archivo de impresión (tabla product_sources). */
export type ProductSource = {
  source_url: string;
  profile_id?: number | null;
  profile_title?: string | null;
  print_seconds?: number | null;
  print_grams?: number | null;
};

/**
 * `product` edita uno existente. `draft` precarga un alta nueva (por ejemplo, lo
 * que llega del importador de MakerWorld) sin convertirla en edición.
 */
export function ProductForm({
  product,
  draft,
  source,
}: {
  product?: AdminProduct;
  draft?: ProductDraft;
  source?: ProductSource | null;
}) {
  const [state, formAction, guardando] = useActionState<ProductFormState, FormData>(saveProduct, {});
  const base: ProductDraft | undefined = product ?? draft;

  const [name, setName] = useState(base?.name ?? "");
  const [slug, setSlug] = useState(product?.slug ?? "");
  // Mientras no se toque a mano, la URL se arma sola a partir del nombre.
  const [slugManual, setSlugManual] = useState(Boolean(product));
  const [line, setLine] = useState(base?.line ?? productLines[0].slug);
  const [consultar, setConsultar] = useState(product ? product.price === null : false);
  const [subiendo, setSubiendo] = useState(false);
  // Solo para calcular el precio mayorista en vivo: los campos siguen sin controlar.
  const [precio, setPrecio] = useState(Number(base?.price ?? 0));
  const [costo, setCosto] = useState(Number(base?.cost ?? 0));
  const [mayoristaManual, setMayoristaManual] = useState(
    base?.wholesale_price_manual && base.wholesale_price ? String(base.wholesale_price) : "",
  );

  const slugFinal = slugManual ? slug : slugify(name);

  return (
    <form action={formAction}>
      {product ? <input type="hidden" name="id" value={product.id} /> : null}

      {state.error ? (
        <p className="mb-6 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
          {state.error}
        </p>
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
                  placeholder="Ej: Cubo infinito — Chico"
                  className={campo}
                />
              </div>

              <div>
                <label htmlFor="slug" className={etiqueta}>
                  URL en la tienda
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-[#441a66]/15 bg-[#faf8fc] focus-within:border-[#8a62ab] focus-within:ring-2 focus-within:ring-[#8a62ab]/25">
                  <span className="pl-4 text-sm text-[#8b8490]">manish3d.com/producto/</span>
                  <input
                    id="slug"
                    name="slug"
                    value={slugFinal}
                    onChange={(evento) => {
                      setSlugManual(true);
                      setSlug(slugify(evento.target.value));
                    }}
                    className="w-full bg-transparent px-1 py-3 text-sm font-semibold outline-none"
                  />
                </div>
                <p className="mt-1.5 text-xs text-[#8b8490]">
                  Se completa sola con el nombre. Si la cambiás en un producto publicado, los links viejos dejan de funcionar.
                </p>
              </div>

              <div>
                <label htmlFor="description" className={etiqueta}>
                  Descripción
                </label>
                <textarea
                  id="description"
                  name="description"
                  rows={4}
                  defaultValue={base?.description ?? ""}
                  placeholder="Qué es, para qué sirve, qué la hace especial."
                  className={`${campo} resize-y`}
                />
              </div>
            </div>
          </section>

          <section className={tarjeta}>
            <h2 className="text-lg font-black">Precio y stock</h2>

            <div className="mt-5 grid grid-cols-2 gap-2 rounded-xl bg-[#f5f3f7] p-1">
              {[
                { valor: false, texto: "Con precio" },
                { valor: true, texto: "Precio a consultar" },
              ].map((opcion) => (
                <label
                  key={opcion.texto}
                  className={`cursor-pointer rounded-lg px-4 py-2.5 text-center text-sm font-bold transition ${
                    consultar === opcion.valor ? "bg-white text-[#6f2fa3] shadow-sm" : "text-[#6b6472]"
                  }`}
                >
                  <input
                    type="radio"
                    name="price_mode"
                    value={opcion.valor ? "consultar" : "precio"}
                    checked={consultar === opcion.valor}
                    onChange={() => setConsultar(opcion.valor)}
                    className="sr-only"
                  />
                  {opcion.texto}
                </label>
              ))}
            </div>

            <div className="mt-5 grid gap-5 sm:grid-cols-2">
              {consultar ? (
                <p className="rounded-xl bg-[#f1ebf6] px-4 py-3 text-sm text-[#6f2fa3] sm:col-span-2">
                  En la tienda se muestra “A consultar” con un botón a WhatsApp, y no se puede agregar al carrito.
                </p>
              ) : (
                <div>
                  <label htmlFor="price" className={etiqueta}>
                    Precio de venta ($)
                  </label>
                  <input
                    id="price"
                    name="price"
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    defaultValue={base?.price ?? ""}
                    onChange={(e) => setPrecio(Number(e.target.value))}
                    className={campo}
                  />
                </div>
              )}
              <div>
                <label htmlFor="cost" className={etiqueta}>
                  Costo ($)
                </label>
                <input
                  id="cost"
                  name="cost"
                  type="number"
                  min="0"
                  step="0.01"
                  defaultValue={base?.cost ?? ""}
                  onChange={(e) => setCosto(Number(e.target.value))}
                  className={campo}
                />
              </div>

              <div>
                <label htmlFor="stock" className={etiqueta}>
                  Stock
                </label>
                <input
                  id="stock"
                  name="stock"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Vacío = a pedido"
                  defaultValue={base?.stock ?? ""}
                  className={campo}
                />
              </div>
              <div>
                <label htmlFor="weight_grams" className={etiqueta}>
                  Peso (gramos)
                </label>
                <input
                  id="weight_grams"
                  name="weight_grams"
                  type="number"
                  min="0"
                  step="1"
                  placeholder="Para cotizar envíos"
                  defaultValue={base?.weight_grams ?? ""}
                  className={campo}
                />
              </div>
            </div>
          </section>

          <section className={tarjeta}>
            <h2 className="text-lg font-black">Precio mayorista</h2>
            <p className="mt-1 text-xs text-[#6b6472]">
              Todos los productos visibles se muestran en mayoristas.manish3d.com con este precio. El precio final es el
              sugerido de venta al público.
            </p>
            <div className="mt-5 space-y-5">
              {!consultar && precio > 0 && !mayoristaManual ? (
                <WholesalePriceHint finalPrice={precio} cost={costo} />
              ) : null}
              {consultar && !mayoristaManual ? (
                <p className="rounded-xl bg-[#f1ebf6] px-4 py-3 text-sm text-[#6f2fa3]">
                  Sin precio final no se calcula: si lo querés en mayoristas, poné el precio a mano.
                </p>
              ) : null}
              <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor="wholesale_price" className={etiqueta}>
                  Precio mayorista a mano ($)
                </label>
                <input
                  id="wholesale_price"
                  name="wholesale_price"
                  type="number"
                  min="1"
                  step="0.01"
                  placeholder="Vacío: se calcula solo"
                  value={mayoristaManual}
                  onChange={(e) => setMayoristaManual(e.target.value)}
                  className={campo}
                />
                <p className="mt-1.5 text-xs text-[#6b6472]">
                  {mayoristaManual
                    ? "Queda fijo aunque cambies el precio final. Borralo para volver al calculado."
                    : "Se recalcula cada vez que guardás con otro precio final."}
                </p>
              </div>
              <div>
                <label htmlFor="wholesale_min_qty" className={etiqueta}>
                  Mínimo mayorista a mano (u.)
                </label>
                <input
                  id="wholesale_min_qty"
                  name="wholesale_min_qty"
                  type="number"
                  min="1"
                  step="1"
                  placeholder="Vacío: se calcula por monto"
                  defaultValue={base?.wholesale_min_qty ?? ""}
                  className={campo}
                />
                <p className="mt-1.5 text-xs text-[#6b6472]">
                  Vacío, son las unidades que llegan al monto mínimo por producto de Mayoristas.
                </p>
              </div>
              </div>
            </div>
          </section>

          <section className={tarjeta}>
            <h2 className="text-lg font-black">Archivo para imprimir</h2>
            <p className="mt-1 text-xs text-[#8b8490]">Solo lo ve el equipo: no aparece en la tienda.</p>
            <label htmlFor="source_url" className={`${etiqueta} mt-4`}>
              Link del modelo
            </label>
            <input
              id="source_url"
              name="source_url"
              type="url"
              defaultValue={source?.source_url ?? ""}
              placeholder="https://makerworld.com/es/models/…"
              className={campo}
            />
            {source?.profile_id ? (
              <>
                <input type="hidden" name="source_profile_id" value={source.profile_id} />
                <input type="hidden" name="source_profile_title" value={source.profile_title ?? ""} />
                <input type="hidden" name="source_print_seconds" value={source.print_seconds ?? ""} />
                <input type="hidden" name="source_print_grams" value={source.print_grams ?? ""} />
                <p className="mt-2 text-xs text-[#6b6472]">
                  Perfil: <strong>{source.profile_title}</strong>
                  {source.print_seconds ? ` · ${formatDuration(source.print_seconds)}` : ""}
                  {source.print_grams ? ` · ${Math.round(source.print_grams)} g` : ""}
                </p>
              </>
            ) : null}
            {source?.source_url ? (
              <a
                href={source.source_url}
                target="_blank"
                rel="noreferrer noopener"
                className="mt-3 inline-block text-sm font-bold text-[#6f2fa3] hover:underline"
              >
                Abrir para descargar el archivo →
              </a>
            ) : null}
          </section>
        </div>

        <div className="space-y-6">
          <section className={tarjeta}>
            <h2 className="text-lg font-black">Publicación</h2>
            <label className="mt-4 flex cursor-pointer items-center justify-between gap-4 rounded-xl bg-[#faf8fc] px-4 py-3">
              <span>
                <span className="block text-sm font-bold">Visible en la tienda</span>
                <span className="text-xs text-[#6b6472]">Si lo desmarcás, queda guardado pero oculto.</span>
              </span>
              <input name="active" type="checkbox" defaultChecked={base?.active ?? true} className="size-5 accent-[#6f2fa3]" />
            </label>

            <label htmlFor="line" className={`${etiqueta} mt-5`}>
              Línea principal
            </label>
            <select id="line" name="line" value={line} onChange={(evento) => setLine(evento.target.value)} className={campo}>
              {productLines.map((item) => (
                <option key={item.slug} value={item.slug}>
                  {item.label}
                </option>
              ))}
            </select>

            <p className={`${etiqueta} mt-5`}>También aparece en</p>
            <div className="flex flex-wrap gap-2">
              {productLines
                .filter((item) => item.slug !== line)
                .map((item) => (
                  <label
                    key={item.slug}
                    className="flex cursor-pointer items-center gap-2 rounded-lg border border-[#441a66]/15 px-3 py-2 text-sm has-[:checked]:border-[#6f2fa3] has-[:checked]:bg-[#f1ebf6] has-[:checked]:font-bold has-[:checked]:text-[#6f2fa3]"
                  >
                    <input
                      type="checkbox"
                      name="extra_lines"
                      value={item.slug}
                      defaultChecked={base?.extra_lines?.includes(item.slug)}
                      className="accent-[#6f2fa3]"
                    />
                    {item.nav}
                  </label>
                ))}
            </div>
          </section>

          <section className={tarjeta}>
            <PhotoGallery initial={base?.images ?? []} folder={slugFinal} onUploadingChange={setSubiendo} />
          </section>
        </div>
      </div>

      <div className="sticky bottom-0 mt-8 flex items-center justify-end gap-3 border-t border-[#441a66]/10 bg-[#f5f3f7]/95 py-4 backdrop-blur">
        {subiendo ? <span className="mr-auto text-sm font-semibold text-[#6f2fa3]">Esperando que terminen de subir las fotos…</span> : null}
        <Link
          href="/admin/productos"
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
