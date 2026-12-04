import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductForm, type AdminProduct, type ProductSource } from "@/components/admin/product-form";
import { createClient } from "@/lib/supabase/server";

export default async function EditarProductoPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ origen?: string }>;
}) {
  const { id } = await params;
  const { origen } = await searchParams;
  const supabase = await createClient();
  const { data } = await supabase
    .from("products")
    .select("id, name, slug, line, extra_lines, description, price, cost, stock, weight_grams, images, active")
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();

  const { data: origenData } = await supabase
    .from("product_sources")
    .select("source_url, profile_id, profile_title, print_seconds, print_grams")
    .eq("product_id", id)
    .maybeSingle();
  const source: ProductSource | null = origenData
    ? { ...origenData, print_grams: origenData.print_grams === null ? null : Number(origenData.print_grams) }
    : null;

  const product: AdminProduct = {
    ...data,
    price: data.price === null ? null : Number(data.price),
    cost: data.cost === null ? null : Number(data.cost),
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Link href="/admin/productos" className="text-sm font-bold text-[#8b8490] hover:text-[#6f2fa3]">
            ← Productos
          </Link>
          <h1 className="mt-2 text-4xl font-black tracking-tight text-[#10091b]">{product.name}</h1>
        </div>
        {product.active ? (
          <Link href={`/producto/${product.slug}`} target="_blank" className="text-sm font-bold text-[#6f2fa3] hover:underline">
            Ver en la tienda →
          </Link>
        ) : null}
      </header>
      {origen === "error" ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-semibold text-amber-800">
          El producto se guardó, pero no el link del archivo. Revisalo abajo y guardá de nuevo.
        </p>
      ) : null}
      <ProductForm product={product} source={source} />
    </div>
  );
}
