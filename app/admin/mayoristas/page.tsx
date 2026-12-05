import Image from "next/image";
import Link from "next/link";
import { WholesaleSettingsForm } from "@/components/admin/wholesale-settings-form";
import { setWholesaleCustomerStatus } from "@/lib/admin/wholesale-actions";
import { categoryLabel, minUnits, money, wholesaleCategories, wholesaleUrl } from "@/lib/mayoristas/catalog";
import { createClient } from "@/lib/supabase/server";

const tarjeta = "rounded-3xl border border-[#441a66]/8 bg-white p-7 shadow-[0_10px_30px_rgba(16,9,27,0.05)]";

export default async function MayoristasAdminPage({ searchParams }: { searchParams: Promise<{ guardado?: string }> }) {
  const { guardado } = await searchParams;
  const supabase = await createClient();
  const [{ data: rows }, { data: settings }, { data: cuentas }, { data: pedidos }] = await Promise.all([
    supabase
      .from("products")
      .select("id, name, line, images, price, wholesale_price, wholesale_price_manual, wholesale_min_qty")
      .eq("active", true)
      .order("name", { ascending: true }),
    supabase.from("wholesale_settings").select("min_order_total, min_line_total, conditions").eq("id", 1).maybeSingle(),
    supabase
      .from("wholesale_customers")
      .select("user_id, store_name, contact_name, phone, city, province, postal_code, tax_id, status, created_at")
      .order("created_at", { ascending: false }),
    supabase
      .from("wholesale_orders")
      .select(
        "id, number, store_name, contact_name, phone, city, created_at, total, units, notes, wholesale_order_items(name, quantity, wholesale_price, retail_price, position)",
      )
      .order("created_at", { ascending: false })
      .limit(30),
  ]);
  const minLine = Number(settings?.min_line_total ?? 0);
  const pendientes = (cuentas ?? []).filter((cuenta) => cuenta.status === "pendiente");
  const ordenEstado: Record<string, number> = { pendiente: 0, aprobado: 1, rechazado: 2 };
  const cuentasOrdenadas = [...(cuentas ?? [])].sort((a, b) => ordenEstado[a.status] - ordenEstado[b.status]);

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

      <section className={tarjeta}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-black text-[#10091b]">Cuentas</h2>
          <p className="text-sm text-[#6b6472]">
            {pendientes.length ? `${pendientes.length} pendiente${pendientes.length === 1 ? "" : "s"} de aprobación` : "Ninguna pendiente"}
          </p>
        </div>
        {cuentasOrdenadas.length ? (
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[44rem] text-sm">
              <thead>
                <tr className="border-b border-[#441a66]/8 text-left text-xs font-bold uppercase tracking-wider text-[#8b8490]">
                  <th className="pb-3">Tienda</th>
                  <th className="pb-3">Contacto</th>
                  <th className="pb-3">Ubicación</th>
                  <th className="pb-3 text-right">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#441a66]/8">
                {cuentasOrdenadas.map((cuenta) => (
                  <tr key={cuenta.user_id}>
                    <td className="py-3">
                      <p className="font-bold">{cuenta.store_name}</p>
                      {cuenta.tax_id ? <p className="text-xs text-[#6b6472]">CUIT {cuenta.tax_id}</p> : null}
                    </td>
                    <td className="py-3 text-[#4d4654]">
                      {cuenta.contact_name}
                      <a href={`https://wa.me/${cuenta.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="block text-xs font-bold text-[#6f2fa3]">
                        {cuenta.phone}
                      </a>
                    </td>
                    <td className="py-3 text-[#4d4654]">
                      {[cuenta.city, cuenta.province].filter(Boolean).join(", ")}
                      {cuenta.postal_code ? <span className="block text-xs text-[#6b6472]">CP {cuenta.postal_code}</span> : null}
                    </td>
                    <td className="py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-2">
                        {(["aprobado", "rechazado"] as const).map((estado) =>
                          cuenta.status === estado ? (
                            <span
                              key={estado}
                              className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${
                                estado === "aprobado" ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200"
                              }`}
                            >
                              {estado === "aprobado" ? "Aprobada" : "Rechazada"}
                            </span>
                          ) : (
                            <form key={estado} action={setWholesaleCustomerStatus}>
                              <input type="hidden" name="user_id" value={cuenta.user_id} />
                              <input type="hidden" name="status" value={estado} />
                              <button
                                className={`rounded-full px-3 py-1 text-xs font-bold transition ${
                                  estado === "aprobado"
                                    ? "bg-[#6f2fa3] text-white hover:bg-[#8544b5]"
                                    : "bg-zinc-100 text-zinc-600 ring-1 ring-zinc-200 hover:bg-zinc-200"
                                }`}
                              >
                                {estado === "aprobado" ? "Aprobar" : "Rechazar"}
                              </button>
                            </form>
                          ),
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="mt-5 rounded-2xl bg-[#faf8fc] p-8 text-center text-sm text-[#6b6472]">
            Todavía no se registró ninguna tienda.
          </p>
        )}
      </section>

      <section className={tarjeta}>
        <h2 className="text-xl font-black text-[#10091b]">Pedidos recibidos</h2>
        {pedidos?.length ? (
          <div className="mt-5 divide-y divide-[#441a66]/8">
            {pedidos.map((pedido) => {
              const items = [...((pedido.wholesale_order_items ?? []) as { name: string; quantity: number; wholesale_price: number; retail_price: number | null; position: number }[])].sort(
                (a, b) => a.position - b.position,
              );
              return (
                <details key={pedido.id} className="group py-3">
                  <summary className="flex cursor-pointer list-none flex-wrap items-center justify-between gap-3">
                    <span>
                      <span className="font-bold">{pedido.store_name}</span>
                      <span className="text-[#6b6472]"> · Pedido N° {pedido.number}</span>
                      <span className="block text-xs text-[#6b6472]">
                        {new Intl.DateTimeFormat("es-AR", { dateStyle: "medium", timeStyle: "short" }).format(new Date(pedido.created_at))} ·{" "}
                        {pedido.units} u. · {pedido.contact_name} · {pedido.city}
                      </span>
                    </span>
                    <span className="font-black tabular-nums text-[#441a66]">{money(Number(pedido.total))}</span>
                  </summary>
                  <table className="mt-3 w-full text-sm">
                    <tbody className="divide-y divide-[#441a66]/5">
                      {items.map((item) => (
                        <tr key={`${item.position}-${item.name}`}>
                          <td className="py-1.5 pr-3">{item.name}</td>
                          <td className="py-1.5 text-right tabular-nums">{item.quantity} u.</td>
                          <td className="py-1.5 text-right tabular-nums text-[#6b6472]">{money(Number(item.wholesale_price))} c/u</td>
                          <td className="py-1.5 text-right tabular-nums text-[#6b6472]">
                            {item.retail_price === null ? "" : `PVP ${money(Number(item.retail_price))}`}
                          </td>
                          <td className="py-1.5 text-right font-bold tabular-nums">{money(Number(item.wholesale_price) * item.quantity)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  {pedido.notes ? <p className="mt-2 text-sm text-[#6b6472]">Notas: {pedido.notes}</p> : null}
                </details>
              );
            })}
          </div>
        ) : (
          <p className="mt-5 rounded-2xl bg-[#faf8fc] p-8 text-center text-sm text-[#6b6472]">Todavía no llegaron pedidos.</p>
        )}
      </section>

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
                    <th className="pb-3 text-right">Mínimo</th>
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
                      <td className="py-3 text-right tabular-nums text-[#4d4654]">
                        {product.wholesale_price === null
                          ? "—"
                          : `${minUnits(Number(product.wholesale_price), minLine, product.wholesale_min_qty)} u.`}
                        {product.wholesale_min_qty ? <span className="block text-xs text-[#6b6472]">A mano</span> : null}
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
            <WholesaleSettingsForm minOrder={Number(settings?.min_order_total ?? 0)} minLine={minLine} conditions={settings?.conditions ?? ""} />
          </div>
        </aside>
      </div>
    </div>
  );
}
