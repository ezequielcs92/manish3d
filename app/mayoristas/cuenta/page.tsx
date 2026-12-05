import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RepeatOrderButton } from "@/components/mayoristas/repeat-order-button";
import { WholesaleHeader } from "@/components/mayoristas/wholesale-header";
import { WholesaleProfileForm } from "@/components/mayoristas/wholesale-profile-form";
import { signOut } from "@/lib/cuenta/actions";
import { money, type WholesaleAccount } from "@/lib/mayoristas/catalog";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Mi cuenta | Mayoristas Manish 3D" };

export const dynamic = "force-dynamic";

const ESTADOS: Record<WholesaleAccount["status"], { texto: string; clase: string; detalle: string }> = {
  pendiente: {
    texto: "Pendiente de aprobación",
    clase: "bg-amber-500/15 text-amber-300 ring-amber-500/30",
    detalle: "Ya podés armar tu lista. Cuando aprobemos la cuenta vas a poder enviar pedidos.",
  },
  aprobado: {
    texto: "Cuenta aprobada",
    clase: "bg-emerald-500/15 text-emerald-300 ring-emerald-500/30",
    detalle: "Armá tu pedido en el catálogo y envialo por WhatsApp: queda guardado acá.",
  },
  rechazado: {
    texto: "Cuenta no aprobada",
    clase: "bg-red-500/15 text-red-300 ring-red-500/30",
    detalle: "Escribinos por WhatsApp si creés que es un error.",
  },
};

function fecha(value: string) {
  return new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "long", year: "numeric" }).format(new Date(value));
}

type Item = { product_id: string | null; name: string; quantity: number; wholesale_price: number; retail_price: number | null; position: number };

export default async function CuentaMayoristaPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/ingresar");

  const [{ data: account }, { data: orders }] = await Promise.all([
    supabase
      .from("wholesale_customers")
      .select("status, store_name, contact_name, phone, city, province, postal_code, address, tax_id")
      .eq("user_id", user.id)
      .maybeSingle(),
    supabase
      .from("wholesale_orders")
      .select(
        "id, number, created_at, total, retail_total, units, notes, wholesale_order_items(product_id, name, quantity, wholesale_price, retail_price, position)",
      )
      .eq("customer_id", user.id)
      .order("number", { ascending: false }),
  ]);

  const cuenta = account as WholesaleAccount | null;
  const estado = cuenta ? ESTADOS[cuenta.status] : null;

  return (
    <>
      <WholesaleHeader loggedIn />
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 lg:py-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#a772ca]">Cuenta mayorista</p>
            <h1 className="mt-2 text-4xl font-black tracking-tight">{cuenta?.store_name ?? "Datos de tu tienda"}</h1>
            <p className="mt-1 text-sm text-[#8f8b94]">{user.email}</p>
          </div>
          <form action={signOut}>
            <button className="text-sm font-semibold text-[#8f8b94] hover:text-white">Cerrar sesión</button>
          </form>
        </div>

        {estado ? (
          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-[#151317] p-5">
            <span className={`rounded-full px-3 py-1 text-xs font-bold ring-1 ${estado.clase}`}>{estado.texto}</span>
            <p className="text-sm text-[#b8b5bd]">{estado.detalle}</p>
          </div>
        ) : (
          <p className="rounded-2xl border border-[#a772ca]/40 bg-[#6f2fa3]/15 p-5 text-sm text-[#d4b3ea]">
            Completá los datos de tu tienda para que podamos aprobar tu cuenta.
          </p>
        )}

        <section className="rounded-2xl border border-white/10 bg-[#151317] p-6 sm:p-8">
          <h2 className="text-xl font-black">Datos de la tienda</h2>
          <p className="mt-1 text-sm text-[#8f8b94]">Viajan con cada pedido: no hace falta cargarlos de nuevo.</p>
          <div className="mt-6">
            <WholesaleProfileForm account={cuenta} />
          </div>
        </section>

        <section>
          <h2 className="text-xl font-black">Mis pedidos</h2>
          {orders?.length ? (
            <div className="mt-4 space-y-4">
              {orders.map((order) => {
                const items = ((order.wholesale_order_items ?? []) as Item[]).sort((a, b) => a.position - b.position);
                return (
                  <article key={order.id} className="rounded-2xl border border-white/10 bg-[#151317] p-6">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-black">Pedido N° {order.number}</h3>
                        <p className="text-sm text-[#8f8b94]">
                          {fecha(order.created_at)} · {order.units} unidades
                        </p>
                      </div>
                      <RepeatOrderButton items={items} />
                    </div>
                    <div className="mt-4 overflow-x-auto">
                      <table className="w-full min-w-[34rem] text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-left text-xs uppercase tracking-wider text-[#8f8b94]">
                            <th className="pb-2 font-bold">Producto</th>
                            <th className="pb-2 text-right font-bold">Unidades</th>
                            <th className="pb-2 text-right font-bold">Mayorista</th>
                            <th className="pb-2 text-right font-bold">PVP sugerido</th>
                            <th className="pb-2 text-right font-bold">Subtotal</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {items.map((item) => (
                            <tr key={`${item.position}-${item.name}`}>
                              <td className="py-2 pr-3">{item.name}</td>
                              <td className="py-2 text-right tabular-nums">{item.quantity}</td>
                              <td className="py-2 text-right tabular-nums">{money(Number(item.wholesale_price))}</td>
                              <td className="py-2 text-right tabular-nums text-[#b8b5bd]">
                                {item.retail_price === null ? "—" : money(Number(item.retail_price))}
                              </td>
                              <td className="py-2 text-right font-bold tabular-nums">
                                {money(Number(item.wholesale_price) * item.quantity)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <div className="mt-4 flex flex-wrap justify-end gap-x-8 gap-y-1 border-t border-white/10 pt-4 text-sm">
                      <span className="text-[#8f8b94]">
                        Vendido a PVP: <span className="font-bold text-white">{money(Number(order.retail_total))}</span>
                      </span>
                      <span>
                        Total estimado: <span className="text-lg font-black">{money(Number(order.total))}</span>
                      </span>
                    </div>
                    {order.notes ? <p className="mt-3 text-sm text-[#b8b5bd]">Notas: {order.notes}</p> : null}
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="mt-4 rounded-2xl border border-white/10 bg-[#151317] p-8 text-center text-sm text-[#b8b5bd]">
              Todavía no enviaste pedidos.
            </p>
          )}
        </section>
      </main>
    </>
  );
}
