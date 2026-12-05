/**
 * Precio mayorista a partir del precio final y del costo interno.
 *
 * El precio final es también el precio sugerido de venta al público: el
 * revendedor lo cobra y se queda con la diferencia. Por eso el mayorista se
 * calcula sobre ese precio y se recalcula cada vez que cambia.
 */

/** Lo que gana el revendedor sobre el precio final: en hobby esperan 35–50%. */
export const RESELLER_MARGIN = 0.35;

/**
 * Piso: el costo interno por tres. No suma la mano de obra de una unidad suelta
 * porque en un pedido por cantidad la preparación se reparte entre las piezas.
 */
export const WHOLESALE_COST_MULTIPLIER = 3;

export type WholesaleQuote = {
  price: number;
  /** Ganancia del revendedor vendiendo al precio final. */
  resellerProfit: number;
  resellerMarginPercent: number;
  /** Lo que queda sobre el costo interno. */
  ownProfit: number;
  ownMarginPercent: number;
  /** El descuento perforaba el piso y el precio quedó en el piso. */
  atFloor: boolean;
  /** El precio final no deja lugar para vender por mayor sin bajar del piso. */
  tooLow: boolean;
};

/** Redondeado a la centena hacia abajo, para no pasarse del descuento. */
const centena = (value: number) => Math.floor(value / 100) * 100;

export function wholesaleQuote(finalPrice: number, cost: number): WholesaleQuote | null {
  if (!(finalPrice > 0)) return null;
  const costo = Math.max(0, cost || 0);
  const floor = Math.ceil((costo * WHOLESALE_COST_MULTIPLIER) / 100) * 100;
  const target = centena(finalPrice * (1 - RESELLER_MARGIN));
  const atFloor = target < floor;
  const price = Math.min(finalPrice, atFloor ? floor : target);
  const resellerProfit = finalPrice - price;
  const ownProfit = price - costo;
  return {
    price,
    resellerProfit,
    resellerMarginPercent: Math.round((resellerProfit / finalPrice) * 100),
    ownProfit,
    ownMarginPercent: price > 0 ? Math.round((ownProfit / price) * 100) : 0,
    atFloor,
    // Si el revendedor gana menos de 20%, no le conviene revender.
    tooLow: resellerProfit / finalPrice < 0.2,
  };
}
