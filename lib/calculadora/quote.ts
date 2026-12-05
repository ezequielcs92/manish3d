import {
  calculate,
  createInitialState,
  defaultMachines,
  materials,
  regions,
  SETTINGS_REGION_CODE,
  type CalculationResult,
  type TariffSettings,
} from "./model";

export type PrintQuoteInput = {
  /** Tiempo de impresión total, en segundos (como lo da MakerWorld). */
  seconds: number;
  grams: number;
  material: string;
  machineId: string;
  materialPricePerKg?: number;
  tariff?: TariffSettings | null;
  /** Piezas que se terminan a mano (un pack de 5 son 5). Por defecto 1. */
  pieces?: number;
  /** Minutos de terminación y armado por pieza. Por defecto, los de la calculadora (5). */
  assemblyMinutesPerPiece?: number;
};

export type PriceOption = {
  id: "costo" | "economico" | "recomendado" | "premium";
  label: string;
  hint: string;
  price: number;
};

export type PrintQuote = {
  result: CalculationResult;
  /** Costo interno que se guarda en el producto (sin mano de obra, igual que el margen de la calculadora). */
  cost: number;
  /** Precio recomendado de la calculadora, redondeado hacia arriba a la centena. */
  price: number;
  materialPricePerKg: number;
  /** Alternativas para elegir, de menor a mayor. */
  options: PriceOption[];
};

/** Redondeado a la centena para que el catálogo no muestre precios como $13.427. */
const centena = (value: number) => Math.ceil(value / 100) * 100;

/** Traduce el tipo de filamento de MakerWorld a los materiales de la calculadora. */
export function materialFromFilament(type: string | null | undefined) {
  const valor = (type ?? "").toUpperCase();
  if (valor.startsWith("PLA")) return "PLA";
  if (valor.startsWith("PETG")) return "PETG";
  if (valor.startsWith("TPU")) return "TPU";
  if (valor.startsWith("ABS") || valor.startsWith("ASA")) return "ABS/ASA";
  return valor ? "Otro" : "PLA";
}

/**
 * Precio de catálogo de una pieza a partir del tiempo y los gramos del perfil
 * de impresión. Usa el mismo modelo que la calculadora del panel, en modo
 * servicio y para una unidad, con la tarifa de luz vigente.
 */
export function quotePrint(input: PrintQuoteInput): PrintQuote {
  const region = regions.find((item) => item.code === SETTINGS_REGION_CODE) ?? regions[1];
  const machine = defaultMachines.find((item) => item.id === input.machineId) ?? defaultMachines[0];
  const material = materials[input.material] ? input.material : "Otro";
  const base = createInitialState(region, input.tariff);
  const segundos = Math.max(0, input.seconds);
  const materialPricePerKg = input.materialPricePerKg ?? base.materialPricePerKg;

  const state = {
    ...base,
    machineId: machine.id,
    material,
    failRatePercent: materials[material].risk,
    materialPricePerKg,
    gramsTotal: Math.max(0, input.grams),
    printTimeHours: Math.floor(segundos / 3600),
    printTimeMinutes: (segundos % 3600) / 60,
    minOrderPrice: Number((region.defaultLaborCost * 0.5).toFixed(2)),
    // Todo se cotiza como una unidad con el tiempo total; el armado escala por pieza.
    postTimeMinutes: (input.assemblyMinutesPerPiece ?? base.postTimeMinutes) * Math.max(1, Math.round(input.pieces ?? 1)),
  };
  const result = calculate(state, machine);
  // El modo costo de la calculadora: costo interno más mano de obra, por dos.
  const costMode = calculate({ ...state, mode: "cost" }, machine);

  return {
    result,
    cost: Math.round(result.breakdown.totalInternalCost),
    price: centena(result.recommendedPrice),
    materialPricePerKg,
    options: [
      { id: "costo" as const, label: "Costo × 2", hint: "Costo y mano de obra, por dos", price: centena(costMode.recommendedPrice) },
      { id: "economico" as const, label: "Económico", hint: "15% menos que el recomendado", price: centena(result.economyPrice) },
      { id: "recomendado" as const, label: "Recomendado", hint: "Precio de servicio de la calculadora", price: centena(result.recommendedPrice) },
      { id: "premium" as const, label: "Premium", hint: "30% más que el recomendado", price: centena(result.premiumPrice) },
    ].sort((a, b) => a.price - b.price),
  };
}
