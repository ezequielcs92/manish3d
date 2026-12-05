import Image from "next/image";
import { OrderBuilder } from "@/components/mayoristas/order-builder";
import { money, wholesaleCategories, type WholesaleProduct } from "@/lib/mayoristas/catalog";
import { createClient } from "@/lib/supabase/server";

// Precios y productos cambian desde el panel: siempre se lee lo último.
export const dynamic = "force-dynamic";

export default async function MayoristasPage() {
  const supabase = await createClient();
  const [{ data: rows }, { data: settings }] = await Promise.all([
    // Todos los productos visibles de la tienda, con su precio mayorista.
    supabase
      .from("products")
      .select("id, name, description, line, images, wholesale_price")
      .eq("active", true)
      .not("wholesale_price", "is", null)
      .order("created_at", { ascending: false }),
    supabase.from("wholesale_settings").select("min_order_total, conditions").eq("id", 1).maybeSingle(),
  ]);

  const lineas = new Set(wholesaleCategories.map((category) => category.slug));
  const products: WholesaleProduct[] = (rows ?? [])
    .filter((row) => lineas.has(row.line))
    .map((row, index) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      category: row.line,
      images: row.images ?? [],
      price_tiers: [{ min: 1, price: Number(row.wholesale_price) }],
      active: true,
      sort_order: index,
    }));
  const minOrder = Number(settings?.min_order_total ?? 0);

  return (
    <>
      <header className="border-b border-white/10 bg-[#0d0c0f]/95">
        <div className="mx-auto flex max-w-[90rem] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-10">
          <div className="flex items-center gap-3">
            <Image src="/brand/logo-header-exact.png" alt="Manish 3D" width={228} height={40} className="h-auto w-36 sm:w-44" priority unoptimized />
            <span className="rounded-md bg-[#6f2fa3]/30 px-2 py-0.5 text-[0.62rem] font-bold uppercase tracking-[0.18em] text-[#c49cde]">
              Mayoristas
            </span>
          </div>
          <a href="#pedido" className="rounded-lg border border-white/15 px-4 py-2 text-sm font-bold transition hover:border-[#8a62ab] hover:bg-[#6f2fa3]/15">
            Mi pedido
          </a>
        </div>
      </header>

      <section className="relative overflow-hidden border-b border-white/10">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(111,47,163,0.35),transparent_60%)]" />
        <div className="relative mx-auto max-w-[90rem] px-4 py-12 sm:px-6 lg:px-10 lg:py-16">
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#a772ca]">Catálogo mayorista</p>
          <h1 className="mt-3 max-w-3xl text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">
            Productos impresos en 3D para tu negocio
          </h1>
          <p className="mt-4 max-w-2xl text-[#b8b5bd]">
            Todo el catálogo de Manish 3D a precio mayorista, fabricado por nosotros. Armá tu pedido acá y mandalo
            por WhatsApp: te confirmamos stock, plazos y forma de pago.
          </p>
          <ul className="mt-6 flex flex-wrap gap-2 text-sm font-semibold">
            <li className="rounded-full border border-white/15 px-4 py-2">Fabricación propia</li>
            <li className="rounded-full border border-white/15 px-4 py-2">Precio mayorista en todo el catálogo</li>
            {minOrder > 0 ? (
              <li className="rounded-full border border-[#a772ca]/40 bg-[#6f2fa3]/15 px-4 py-2 text-[#d4b3ea]">
                Pedido mínimo {money(minOrder)}
              </li>
            ) : null}
            <li className="rounded-full border border-white/15 px-4 py-2">Envíos a todo el país</li>
          </ul>
          {settings?.conditions ? (
            <p className="mt-6 max-w-3xl whitespace-pre-line rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-[#b8b5bd]">
              {settings.conditions}
            </p>
          ) : null}
        </div>
      </section>

      <OrderBuilder products={products} minOrder={minOrder} />

      <footer className="border-t border-white/10 px-4 py-8 text-center text-xs text-[#8f8b94]">
        Manish 3D · Precios mayoristas en pesos argentinos, sujetos a confirmación al recibir el pedido.
      </footer>
    </>
  );
}
