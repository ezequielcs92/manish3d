import Link from "next/link";
import { notFound } from "next/navigation";
import { WholesaleForm } from "@/components/admin/wholesale-form";
import { normalizeTiers } from "@/lib/mayoristas/catalog";
import { createClient } from "@/lib/supabase/server";

export default async function EditarMayoristaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("wholesale_products")
    .select("id, name, description, category, images, price_tiers, active, sort_order")
    .eq("id", id)
    .maybeSingle();

  if (!data) notFound();

  return (
    <div>
      <header className="mb-8">
        <Link href="/admin/mayoristas" className="text-sm font-bold text-[#6f2fa3]">
          ← Mayoristas
        </Link>
        <h1 className="mt-2 text-4xl font-black tracking-tight text-[#10091b]">{data.name}</h1>
      </header>
      <WholesaleForm product={{ ...data, images: data.images ?? [], price_tiers: normalizeTiers(data.price_tiers) }} />
    </div>
  );
}
