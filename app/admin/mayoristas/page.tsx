import Image from "next/image";
import Link from "next/link";
import { IconPlus } from "@/components/admin/icons";
import { WholesaleSettingsForm } from "@/components/admin/wholesale-settings-form";
import { toggleWholesaleActive } from "@/lib/admin/wholesale-actions";
import { categoryLabel, money, normalizeTiers, wholesaleUrl } from "@/lib/mayoristas/catalog";
import { createClient } from "@/lib/supabase/server";

const tarjeta = "rounded-3xl border border-[#441a66]/8 bg-white p-7 shadow-[0_10px_30px_rgba(16,9,27,0.05)]";

export default async function MayoristasAdminPage({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { guardado } = await searchParams;
  const supabase = await createClient();
  const [{ data: rows }, { data: settings }] = await Promise.all([
    supabase
      .from("wholesale_products")
      .select("id, name, category, images, price_tiers, active, sort_order")
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase.from("wholesale_settings").select("min_order_total, conditions").eq("id", 1).maybeSingle(),
  ]);

  const products = (rows ?? []).map((row) => ({ ...row, price_tiers: normalizeTiers(row.price_tiers) }));
  const publicados = products.filter((product) => product.active).length;
  const sinPrecio = products.filter((product) => !product.price_tiers.length).length;

  return (
    <div className="space-y-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#8a62ab]">Catálogo mayorista</p>
          <h1 className="mt-1 text-4xl font-black tracking-tight text-[#10091b]">Mayoristas</h1>
          <p className="mt-2 text-sm text-[#6b6472]">
            Para tiendas de juegos de mesa, rol y TCG. Se comparte solo por link:{" "}
            <a href={wholesaleUrl} target="_blank" rel="noreferrer" className="font-bold text-[#6f2fa3]">
              {wholesaleUrl.replace("https://", "")}
            </a>
          </p>
        </div>
        <Link
          href="/admin/mayoristas/nuevo"
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#6f2fa3] px-5 py-3 text-sm font-bold text-white shadow-[0_10px_30px_rgba(111,47,163,0.3)] transition hover:bg-[#8544b5]"
        >
          <IconPlus className="size-4" /> Agregar producto
        </Link>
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
              {sinPrecio ? ` · ${sinPrecio} sin precio` : ""}
            </p>
          </div>

          <div className="mt-5 overflow-x-auto">
            {products.length ? (
              <table className="w-full min-w-[40rem] text-sm">
                <thead>
                  <tr className="border-b border-[#441a66]/8 text-left text-xs font-bold uppercase tracking-wider text-[#8b8490]">
                    <th className="pb-3">Producto</th>
                    <th className="pb-3">Precios</th>
                    <th className="pb-3">Estado</th>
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
                            <p className="text-xs text-[#6b6472]">{categoryLabel(product.category)}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 text-[#4d4654]">
                        {product.price_tiers.length ? (
                          product.price_tiers.map((tier) => (
                            <span key={tier.min} className="block tabular-nums">
                              {tier.min}+ u. · {money(tier.price)}
                            </span>
                          ))
                        ) : (
                          <span className="font-semibold text-amber-700">Sin precio</span>
                        )}
                      </td>
                      <td className="py-3">
                        <form action={toggleWholesaleActive}>
                          <input type="hidden" name="id" value={product.id} />
                          <input type="hidden" name="active" value={String(!product.active)} />
                          <button
                            disabled={!product.active && !product.price_tiers.length}
                            title={!product.active && !product.price_tiers.length ? "Cargale precio para publicarlo" : undefined}
                            className={`rounded-full px-3 py-1 text-xs font-bold ring-1 transition disabled:cursor-not-allowed disabled:opacity-50 ${
                              product.active
                                ? "bg-emerald-50 text-emerald-700 ring-emerald-200 hover:bg-emerald-100"
                                : "bg-zinc-100 text-zinc-600 ring-zinc-200 hover:bg-zinc-200"
                            }`}
                          >
                            {product.active ? "Publicado" : "Oculto"}
                          </button>
                        </form>
                      </td>
                      <td className="py-3 text-right">
                        <Link href={`/admin/mayoristas/${product.id}`} className="font-bold text-[#6f2fa3]">
                          Editar
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="rounded-2xl bg-[#faf8fc] p-8 text-center text-sm text-[#6b6472]">Todavía no hay productos mayoristas.</p>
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
