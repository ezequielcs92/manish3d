import { externalLines, productLines, type ProductLine } from "@/lib/store/lines";

/** Dirección pública del catálogo; se comparte solo por link. */
export const wholesaleUrl = "https://mayoristas.manish3d.com";

export type PriceTier = { min: number; price: number };

export type WholesaleProduct = {
  id: string;
  name: string;
  description: string | null;
  category: string;
  images: string[];
  price_tiers: PriceTier[];
  active: boolean;
  sort_order: number;
  /** Precio sugerido de venta al público: el precio final de la tienda. */
  retail_price?: number | null;
};

/**
 * Unidades mínimas de un producto: las que llegan al monto mínimo por producto
 * (con $20.000 y un mayorista de $4.600 son 5 u.), salvo que tenga un mínimo
 * puesto a mano. La misma regla está en create_wholesale_order.
 */
export function minUnits(wholesalePrice: number, minLineTotal: number, manual?: number | null) {
  if (manual && manual >= 1) return Math.floor(manual);
  if (!(wholesalePrice > 0) || !(minLineTotal > 0)) return 1;
  return Math.max(1, Math.ceil(minLineTotal / wholesalePrice));
}

/** Cuenta de la tienda en el catálogo mayorista. */
export type WholesaleAccount = {
  status: "pendiente" | "aprobado" | "rechazado";
  store_name: string;
  contact_name: string;
  phone: string;
  city: string;
  province: string | null;
  postal_code: string | null;
  address: string | null;
  tax_id: string | null;
};

/** Donde el navegador guarda la lista en curso, para retomarla o repetir un pedido. */
export const ORDER_STORAGE_KEY = "manish3d-pedido-mayorista";

/**
 * El catálogo mayorista muestra todos los productos de la tienda: se agrupa por
 * línea. Las líneas que viven en otro sitio (Lúdica) no entran.
 */
export const wholesaleCategories = productLines
  .filter((line) => !externalLines[line.slug as ProductLine])
  .map((line) => ({ slug: line.slug, label: line.nav }));

export function categoryLabel(slug: string) {
  return wholesaleCategories.find((category) => category.slug === slug)?.label ?? "";
}

export function isWholesaleCategory(value: string) {
  return wholesaleCategories.some((category) => category.slug === value);
}

/** Escalas válidas y ordenadas por cantidad mínima, sin repetidos. */
export function normalizeTiers(raw: unknown): PriceTier[] {
  if (!Array.isArray(raw)) return [];
  const porMinimo = new Map<number, number>();
  for (const item of raw) {
    const min = Number((item as PriceTier)?.min);
    const price = Number((item as PriceTier)?.price);
    if (Number.isInteger(min) && min >= 1 && Number.isFinite(price) && price > 0) porMinimo.set(min, price);
  }
  return [...porMinimo.entries()].sort((a, b) => a[0] - b[0]).map(([min, price]) => ({ min, price }));
}

/** Pedido mínimo por producto: la cantidad de la primera escala. */
export function minQuantity(tiers: PriceTier[]) {
  return tiers[0]?.min ?? 1;
}

/** Precio unitario para una cantidad: la escala más alta alcanzada. */
export function unitPrice(tiers: PriceTier[], quantity: number) {
  let price: number | null = null;
  for (const tier of tiers) if (quantity >= tier.min) price = tier.price;
  return price;
}

/** Texto de rango de una escala: "1 a 9 u." o "10 u. o más". */
export function tierRange(tiers: PriceTier[], index: number) {
  const tier = tiers[index];
  const next = tiers[index + 1];
  if (!next) return `${tier.min} u. o más`;
  return next.min - 1 === tier.min ? `${tier.min} u.` : `${tier.min} a ${next.min - 1} u.`;
}

export function money(value: number) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);
}
