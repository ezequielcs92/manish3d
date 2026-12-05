import Image from "next/image";
import Link from "next/link";
import { WholesaleSettingsForm } from "@/components/admin/wholesale-settings-form";
import { categoryLabel, money, wholesaleCategories, wholesaleUrl } from "@/lib/mayoristas/catalog";
import { createClient } from "@/lib/supabase/server";

const tarjeta = "rounded-3xl border border-[#441a66]/8 bg-white p-7 shadow-[0_10px_30px_rgba(16,9,27,0.05)]";

export default async function MayoristasAdminPage({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { guardado } = await searchParams;
  const supabase = await createClient();
  const [{ data: rows }, { data: settings }] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, line, images, price, wholesale_price, wholesale_price_manual")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase.from("wholesale_settings").select("min_order_total, conditions").eq("id", 1).maybeSingle(),
  ]);

  // Lo mismo que ve el catálogo: los visibles de la tienda, sin las líneas de otros sitios.
  const lineas = new Set(wholesaleCategories.map((category) => category.slug));
  const products = (rows ?? []).filter((row) => lineas.has(row.line));
  const publicados = products.filter((product) => product.wholesale_price !== null).length;
  const sinPrecio = products.length - publicados;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#8a62ab]">Catálogo mayorista</p>
          <h1 className="mt-1 text-4xl font-black tracking-tight text-[#10091b]">Mayoristas</h1>
          <p className="mt-2 text-sm text-[#6b6472]">
            Todos los productos visibles de la tienda, con su precio mayorista. Se comparte solo por link:{" "}
            <a href={wholesaleUrl} target="_blank" rel="noreferrer" className="font-bold text-[#6f2fa3]">
              {wholesaleUrl.replace("https://", "")}
            </a>
          </p>
        </div>
      </header>

      {guardado ? (
        <p className="rounded-xl bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-700">“{guardado}” guardado.</p>
      ) : null}

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_22rem]">
        <section className={tarjeta}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-black text-[#10091b]">Productos</h2>
            <p className="text-sm text-[#6b6472]">
              {publicados} publicado{publicados === 1 ? "" : "s"}
              {sinPrecio ? ` · ${sinPrecio} sin precio mayorista (a consultar)` : ""}
            </p>
          </div>

          <div className="mt-5 overflow-x-auto">
            {products.length ? (
              <table className="w-full min-w-[40rem] text-sm">
                <thead>
                  <tr className="border-b border-[#441a66]/8 text-left text-xs font-bold uppercase tracking-wider text-[#8b8490]">
                    <th className="pb-3">Producto</th>
                    <th className="pb-3 text-right">Precio final</th>
                    <th className="pb-3 text-right">Mayorista</th>
                    <th className="pb-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#441a66]/8">
                  {products.map((product) => (
                    <tr key={product.id}>
                      <td className="py-3">
                        <div className="flex items-center gap-3">
                          <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-[#f5f3f7]">
                            {product.images?.[0] ? (
                              <Image src={product.images[0]} alt="" fill className="object-cover" unoptimized />
                            ) : null}
                          </div>
                          <div>
                            <p className="font-bold">{product.name}</p>
                            <p className="text-xs text-[#6b6472]">{categoryLabel(product.line)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-right tabular-nums text-[#4d4654]">
                        {product.price === null ? "A consultar" : money(Number(product.price))}
                      </td>
                      <td className="py-3 text-right tabular-nums">
                        {product.wholesale_price === null ? (
                          <span className="font-semibold text-amber-700">Sin precio</span>
                        ) : (
                          <>
                            <span className="font-bold text-[#441a66]">{money(Number(product.wholesale_price))}</span>
                            {product.wholesale_price_manual ? (
                              <span className="block text-xs text-[#6b6472]">A mano</span>
                            ) : null}
                          </>
                        )}
                      </td>
                      <td className="py-3 text-right">
                        <Link href={`/admin/productos/${product.id}`} className="font-bold text-[#6f2fa3]">
                          Editar
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="rounded-2xl bg-[#faf8fc] p-8 text-center text-sm text-[#6b6472]">No hay productos visibles en la tienda.</p>
            )}
          </div>
        </section>

        <aside className={tarjeta}>
          <h2 className="text-xl font-black text-[#10091b]">Condiciones</h2>
          <div className="mt-5">
            <WholesaleSettingsForm minOrder={Number(settings?.min_order_total ?? 0)} conditions={settings?.conditions ?? ""} />
          </div>
        </aside>
      </div>
    </div>
  );
}
