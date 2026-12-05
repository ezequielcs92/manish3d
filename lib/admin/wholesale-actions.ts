"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isWholesaleCategory, normalizeTiers } from "@/lib/mayoristas/catalog";
import { createClient } from "@/lib/supabase/server";

export type WholesaleFormState = { error?: string; ok?: number };

const IMAGENES_MAX = 6;

function texto(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function revalidar() {
  revalidatePath("/admin/mayoristas");
  revalidatePath("/mayoristas");
}

/** Alta y edición de un producto mayorista con sus escalas de precio. */
export async function saveWholesaleProduct(_prev: WholesaleFormState, formData: FormData): Promise<WholesaleFormState> {
  const id = texto(formData, "id");
  const name = texto(formData, "name");
  const category = texto(formData, "category");
  const active = formData.get("active") === "on";

  if (!name) return { error: "El producto necesita un nombre." };
  if (!isWholesaleCategory(category)) return { error: "Elegí una categoría." };

  const minimos = formData.getAll("tier_min").map(String);
  const precios = formData.getAll("tier_price").map(String);
  const filas = minimos
    .map((min, index) => ({ min: min.trim(), price: (precios[index] ?? "").trim().replace(",", ".") }))
    .filter((fila) => fila.min || fila.price);

  if (filas.some((fila) => !Number.isInteger(Number(fila.min)) || Number(fila.min) < 1)) {
    return { error: "Las cantidades de cada escala tienen que ser números enteros desde 1." };
  }
  if (filas.some((fila) => !(Number(fila.price) > 0))) {
    return { error: "Cada escala necesita un precio mayor a cero." };
  }
  const tiers = normalizeTiers(filas.map((fila) => ({ min: Number(fila.min), price: Number(fila.price) })));
  if (tiers.length !== filas.length) return { error: "Hay dos escalas con la misma cantidad mínima." };
  if (active && !tiers.length) return { error: "Para publicarlo, cargá al menos una escala de precio." };

  let images: string[] = [];
  try {
    const parsed = JSON.parse(texto(formData, "images") || "[]");
    images = Array.isArray(parsed) ? parsed.filter((url): url is string => typeof url === "string").slice(0, IMAGENES_MAX) : [];
  } catch {
    return { error: "No se pudo leer la galería de fotos. Recargá la página y probá de nuevo." };
  }

  const sortOrder = Number(texto(formData, "sort_order") || 0);

  const datos = {
    name,
    category,
    description: texto(formData, "description") || null,
    images,
    price_tiers: tiers,
    active,
    sort_order: Number.isInteger(sortOrder) ? sortOrder : 0,
  };

  const supabase = await createClient();
  const { error } = id
    ? await supabase.from("wholesale_products").update(datos).eq("id", id)
    : await supabase.from("wholesale_products").insert(datos);

  if (error) return { error: "No se pudo guardar el producto. Probá de nuevo." };

  revalidar();
  redirect(`/admin/mayoristas?guardado=${encodeURIComponent(name)}`);
}

/** Pedido mínimo y condiciones que se muestran arriba del catálogo. */
export async function saveWholesaleSettings(_prev: WholesaleFormState, formData: FormData): Promise<WholesaleFormState> {
  const raw = texto(formData, "min_order_total").replace(",", ".");
  const minimo = raw ? Number(raw) : 0;
  if (!Number.isFinite(minimo) || minimo < 0) return { error: "El pedido mínimo tiene que ser un número positivo." };

  const rawLinea = texto(formData, "min_line_total").replace(",", ".");
  const minimoLinea = rawLinea ? Number(rawLinea) : 0;
  if (!Number.isFinite(minimoLinea) || minimoLinea < 0) return { error: "El monto mínimo por producto tiene que ser un número positivo." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("wholesale_settings")
    .update({ min_order_total: minimo, min_line_total: minimoLinea, conditions: texto(formData, "conditions") || null })
    .eq("id", 1);

  if (error) return { error: "No se pudieron guardar las condiciones." };

  revalidar();
  return { ok: Date.now() };
}

/** Publicar u ocultar desde el listado. */
export async function toggleWholesaleActive(formData: FormData) {
  const id = texto(formData, "id");
  const active = formData.get("active") === "true";
  if (!id) return;

  const supabase = await createClient();
  if (active) {
    // Sin escalas no hay precio: no se publica.
    const { data } = await supabase.from("wholesale_products").select("price_tiers").eq("id", id).single();
    if (!normalizeTiers(data?.price_tiers).length) return;
  }
  await supabase.from("wholesale_products").update({ active }).eq("id", id);
  revalidar();
}

/** Aprobar o rechazar una cuenta mayorista desde el panel. */
export async function setWholesaleCustomerStatus(formData: FormData) {
  const userId = texto(formData, "user_id");
  const status = texto(formData, "status");
  if (!userId || !["pendiente", "aprobado", "rechazado"].includes(status)) return;

  const supabase = await createClient();
  await supabase.from("wholesale_customers").update({ status }).eq("user_id", userId);
  revalidar();
  revalidatePath("/mayoristas", "layout");
}
