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
};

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
