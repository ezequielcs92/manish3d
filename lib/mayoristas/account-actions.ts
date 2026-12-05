"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export type WholesaleProfileState = { error?: string; ok?: number };

function texto(formData: FormData, key: string, max = 200) {
  return String(formData.get(key) ?? "").trim().slice(0, max);
}

/** Alta o edición de los datos de la tienda. El estado lo maneja gestión. */
export async function saveWholesaleProfile(_prev: WholesaleProfileState, formData: FormData): Promise<WholesaleProfileState> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Tu sesión venció. Volvé a ingresar." };

  const datos = {
    user_id: user.id,
    store_name: texto(formData, "store_name"),
    contact_name: texto(formData, "contact_name"),
    phone: texto(formData, "phone", 40),
    city: texto(formData, "city"),
    province: texto(formData, "province") || null,
    postal_code: texto(formData, "postal_code", 20) || null,
    address: texto(formData, "address", 300) || null,
    tax_id: texto(formData, "tax_id", 20) || null,
  };

  if (!datos.store_name || !datos.contact_name || !datos.phone || !datos.city) {
    return { error: "Completá el nombre de la tienda, tu nombre, el teléfono y la ciudad." };
  }

  const { error } = await supabase.from("wholesale_customers").upsert(datos, { onConflict: "user_id" });
  if (error) return { error: "No se pudieron guardar los datos. Probá de nuevo." };

  revalidatePath("/mayoristas", "layout");
  revalidatePath("/admin/mayoristas");
  return { ok: Date.now() };
}

export type SendOrderResult = { number: number } | { error: string };

/**
 * Guarda el pedido con número propio. Solo viajan productos y cantidades: los
 * precios y los mínimos los toma y valida la base (create_wholesale_order).
 */
export async function sendWholesaleOrder(
  items: { product_id: string; quantity: number }[],
  notes: string,
): Promise<SendOrderResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Ingresá a tu cuenta para enviar el pedido." };

  const limpios = items
    .filter((item) => typeof item.product_id === "string" && Number.isInteger(item.quantity) && item.quantity > 0)
    .slice(0, 200);
  if (!limpios.length) return { error: "El pedido está vacío." };

  const { data, error } = await supabase.rpc("create_wholesale_order", {
    p_items: limpios,
    p_notes: notes.slice(0, 1000),
  });

  if (error) {
    const mensaje = error.message ?? "";
    if (mensaje.includes("cuenta_no_aprobada")) return { error: "Tu cuenta todavía no está aprobada." };
    if (mensaje.includes("pedido_minimo")) return { error: "El pedido no llega al mínimo." };
    if (mensaje.includes("pedido_vacio")) return { error: "Ninguno de los productos está disponible ahora. Recargá la página." };
    const minimo = mensaje.match(/minimo_producto:(\d+):(.+)/);
    if (minimo) return { error: `“${minimo[2]}” se pide de a ${minimo[1]} u. como mínimo. Recargá la página.` };
    return { error: "No se pudo guardar el pedido. Probá de nuevo." };
  }

  const fila = Array.isArray(data) ? data[0] : data;
  revalidatePath("/mayoristas", "layout");
  revalidatePath("/admin/mayoristas");
  return { number: Number(fila?.order_number) };
}
