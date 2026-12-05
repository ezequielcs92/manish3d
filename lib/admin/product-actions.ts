"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { costoEmbebido } from "@/lib/admin/product-cost";
import { slugify } from "@/lib/admin/slug";
import { wholesaleQuote } from "@/lib/calculadora/wholesale";
import { isProductLine } from "@/lib/store/lines";
import { createClient } from "@/lib/supabase/server";

export type ProductFormState = { error?: string };

const IMAGENES_MAX = 6;
const BUCKET = "productos";

function texto(formData: FormData, key: string) {
  return String(formData.get(key) ?? "").trim();
}

function numeroOpcional(formData: FormData, key: string) {
  const raw = texto(formData, key);
  if (!raw) return null;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : Number.NaN;
}

/** Ruta dentro del bucket si la URL es una foto propia; null si es externa. */
function rutaEnBucket(url: string) {
  const marca = `/storage/v1/object/public/${BUCKET}/`;
  const indice = url.indexOf(marca);
  return indice === -1 ? null : decodeURIComponent(url.slice(indice + marca.length));
}

function revalidarCatalogo() {
  revalidatePath("/admin");
  revalidatePath("/admin/productos");
  revalidatePath("/tienda");
  revalidatePath("/");
  revalidatePath("/mayoristas");
  revalidatePath("/admin/mayoristas");
}

/** Precio mayorista calculado desde el precio final y el costo; null si no hay precio final. */
function mayoristaCalculado(price: number | null, cost: number) {
  return price ? (wholesaleQuote(price, cost)?.price ?? null) : null;
}

/**
 * Alta y edición desde la página del producto. Las fotos ya llegan subidas: el
 * navegador las comprime y las sube directo al bucket, porque una server action
 * no acepta más de 1 MB y cualquier foto de celular lo supera.
 */
export async function saveProduct(_prev: ProductFormState, formData: FormData): Promise<ProductFormState> {
  const supabase = await createClient();
  const id = texto(formData, "id");
  const name = texto(formData, "name");
  const slug = slugify(texto(formData, "slug") || name);
  const line = texto(formData, "line");
  const consultar = texto(formData, "price_mode") === "consultar";
  const price = consultar ? null : numeroOpcional(formData, "price");
  const cost = numeroOpcional(formData, "cost");
  const stock = numeroOpcional(formData, "stock");
  const weight = numeroOpcional(formData, "weight_grams");

  if (!name) return { error: "El producto necesita un nombre." };
  if (!slug) return { error: "La URL del producto quedó vacía: revisá el nombre." };
  if (!isProductLine(line)) return { error: "Elegí la línea principal del producto." };
  if (!consultar && (price === null || Number.isNaN(price) || price <= 0)) {
    return { error: "Cargá un precio mayor a cero, o marcá el producto como “a consultar”." };
  }
  // Puesto a mano queda fijo; vacío, se recalcula en cada guardado.
  const mayoristaManual = numeroOpcional(formData, "wholesale_price");
  if (Number.isNaN(mayoristaManual) || mayoristaManual === 0) {
    return { error: "El precio mayorista a mano tiene que ser mayor a cero, o dejalo vacío para que se calcule." };
  }
  const minimoMayorista = numeroOpcional(formData, "wholesale_min_qty");
  if (Number.isNaN(minimoMayorista) || (minimoMayorista !== null && (minimoMayorista < 1 || !Number.isInteger(minimoMayorista)))) {
    return { error: "El mínimo mayorista tiene que ser un número entero de 1 o más, o dejalo vacío." };
  }
  if ([cost, stock, weight].some((value) => Number.isNaN(value))) {
    return { error: "Costo, stock y peso tienen que ser números positivos." };
  }
  if (stock !== null && !Number.isInteger(stock)) return { error: "El stock tiene que ser un número entero." };

  const sourceUrl = texto(formData, "source_url");
  if (sourceUrl && !/^https?:\/\/\S+$/.test(sourceUrl)) {
    return { error: "El link del archivo tiene que empezar con https:// (por ejemplo, el de MakerWorld)." };
  }

  let images: string[] = [];
  try {
    const parsed = JSON.parse(texto(formData, "images") || "[]");
    images = Array.isArray(parsed) ? parsed.filter((url): url is string => typeof url === "string").slice(0, IMAGENES_MAX) : [];
  } catch {
    return { error: "No se pudo leer la galería de fotos. Recargá la página y probá de nuevo." };
  }

  const extraLines = [...new Set(formData.getAll("extra_lines").map(String).filter(isProductLine))].filter(
    (value) => value !== line,
  );

  const datos = {
    name,
    slug,
    line,
    extra_lines: extraLines,
    description: texto(formData, "description") || null,
    price,
    stock: stock === null ? null : Math.trunc(stock),
    weight_grams: weight === null ? null : Math.round(weight),
    images,
    active: formData.get("active") === "on",
    wholesale_price: mayoristaManual ?? mayoristaCalculado(price, cost ?? 0),
    wholesale_price_manual: mayoristaManual !== null,
    wholesale_min_qty: minimoMayorista,
  };

  let fotosAnteriores: string[] = [];

  if (id) {
    const { data: actual } = await supabase.from("products").select("images").eq("id", id).single();
    fotosAnteriores = actual?.images ?? [];
  }

  const { data: guardado, error } = id
    ? await supabase.from("products").update(datos).eq("id", id).select("id").single()
    : await supabase.from("products").insert(datos).select("id").single();

  if (error || !guardado) {
    if (error?.code === "23505") return { error: `Ya existe un producto con la URL “${slug}”. Cambiá el nombre o la URL.` };
    return { error: "No se pudo guardar el producto. Probá de nuevo." };
  }

  // El costo va aparte, en product_costs: products es de lectura pública.
  const { error: errorCosto } = await supabase
    .from("product_costs")
    .upsert({ product_id: guardado.id, cost: cost ?? 0 }, { onConflict: "product_id" });

  // Las fotos que se sacaron de la galería se borran del bucket para no
  // acumular archivos huérfanos. Las URLs externas no se tocan.
  const quitadas = fotosAnteriores
    .filter((url) => !images.includes(url))
    .map(rutaEnBucket)
    .filter((ruta): ruta is string => Boolean(ruta));
  if (quitadas.length) await supabase.storage.from(BUCKET).remove(quitadas);

  revalidarCatalogo();
  revalidatePath(`/producto/${slug}`);

  // El producto ya quedó guardado: si falla el link, se avisa en su página en
  // vez de volver al formulario (reenviarlo duplicaría un alta nueva).
  if (errorCosto) redirect(`/admin/productos/${guardado.id}?costo=error`);

  const origenOk = await guardarOrigen(supabase, guardado.id, sourceUrl, formData, !id);
  if (!origenOk) redirect(`/admin/productos/${guardado.id}?origen=error`);

  redirect(`/admin/productos?guardado=${encodeURIComponent(name)}`);
}

/**
 * Link al archivo de impresión (MakerWorld u otro), en product_sources: es un
 * dato interno y products se lee sin sesión desde la tienda.
 */
async function guardarOrigen(
  supabase: Awaited<ReturnType<typeof createClient>>,
  productId: string,
  sourceUrl: string,
  formData: FormData,
  esNuevo: boolean,
) {
  if (!sourceUrl) {
    if (esNuevo) return true;
    const { error } = await supabase.from("product_sources").delete().eq("product_id", productId);
    return !error;
  }

  const fila: Record<string, unknown> = { product_id: productId, source_url: sourceUrl };
  // Los datos del perfil solo llegan desde el importador; al editar a mano el
  // link se conservan los que ya estaban.
  const perfil = Number(texto(formData, "source_profile_id"));
  if (Number.isFinite(perfil) && perfil > 0) {
    const segundos = Number(texto(formData, "source_print_seconds"));
    const gramos = Number(texto(formData, "source_print_grams"));
    fila.profile_id = perfil;
    fila.profile_title = texto(formData, "source_profile_title").slice(0, 300) || null;
    fila.print_seconds = Number.isFinite(segundos) && segundos >= 0 ? Math.round(segundos) : null;
    fila.print_grams = Number.isFinite(gramos) && gramos >= 0 ? gramos : null;
  }

  const { error } = await supabase.from("product_sources").upsert(fila, { onConflict: "product_id" });
  return !error;
}

export type BulkAction = "activar" | "ocultar" | "consultar" | "precio" | "stock" | "eliminar";

/** Acciones masivas del listado, sobre los productos seleccionados. */
export type BulkResult = { error: string } | { count: number; error?: undefined };

export async function bulkUpdateProducts(ids: string[], action: BulkAction, value?: number): Promise<BulkResult> {
  if (!ids.length) return { error: "No hay productos seleccionados." };
  if (action === "eliminar") return eliminarProductos(ids);

  let cambios: Record<string, unknown>;
  switch (action) {
    case "activar":
      cambios = { active: true };
      break;
    case "ocultar":
      cambios = { active: false };
      break;
    case "consultar":
      cambios = { price: null };
      break;
    case "precio":
      if (value === undefined || !Number.isFinite(value) || value <= 0) return { error: "El precio tiene que ser mayor a cero." };
      cambios = { price: value };
      break;
    case "stock":
      if (value === undefined || !Number.isInteger(value) || value < 0) return { error: "El stock tiene que ser un entero positivo." };
      cambios = { stock: value };
      break;
    default:
      return { error: "Acción desconocida." };
  }

  const supabase = await createClient();
  const { error, count } = await supabase.from("products").update(cambios, { count: "exact" }).in("id", ids);

  if (error) return { error: "No se pudieron actualizar los productos." };

  if (action === "precio" || action === "consultar") await recalcularMayoristas(supabase, ids);
  revalidarCatalogo();
  return { count: count ?? ids.length };
}

/** Tras cambiar precios en masa, recalcula el mayorista de los que no lo tienen puesto a mano. */
async function recalcularMayoristas(supabase: Awaited<ReturnType<typeof createClient>>, ids: string[]) {
  const { data } = await supabase
    .from("products")
    .select("id, price, product_costs(cost)")
    .in("id", ids)
    .eq("wholesale_price_manual", false);
  for (const producto of data ?? []) {
    const price = producto.price === null ? null : Number(producto.price);
    await supabase
      .from("products")
      .update({ wholesale_price: mayoristaCalculado(price, costoEmbebido(producto.product_costs) ?? 0) })
      .eq("id", producto.id);
  }
}

/**
 * Borra productos para siempre. Los pedidos que los incluyen se conservan (la
 * línea del pedido queda sin producto); origen y costo se borran en cascada.
 * Las fotos quedan en el bucket: otras tablas pueden apuntar a las mismas URLs.
 */
async function eliminarProductos(ids: string[]): Promise<BulkResult> {
  const supabase = await createClient();
  const { error, count } = await supabase.from("products").delete({ count: "exact" }).in("id", ids);

  if (error) return { error: "No se pudieron eliminar los productos." };
  if (!count) return { error: "No se eliminó ningún producto: tu usuario no tiene permiso para borrar." };

  revalidarCatalogo();
  return { count };
}
