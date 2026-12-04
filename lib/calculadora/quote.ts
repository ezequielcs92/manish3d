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
};

export type PrintQuote = {
  result: CalculationResult;
  /** Costo interno que se guarda en el producto (sin mano de obra, igual que el margen de la calculadora). */
  cost: number;
  /** Precio recomendado de la calculadora, redondeado hacia arriba a la centena. */
  price: number;
  materialPricePerKg: number;
};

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

  const result = calculate(
    {
      ...base,
      machineId: machine.id,
      material,
      failRatePercent: materials[material].risk,
      materialPricePerKg,
      gramsTotal: Math.max(0, input.grams),
      printTimeHours: Math.floor(segundos / 3600),
      printTimeMinutes: (segundos % 3600) / 60,
      minOrderPrice: Number((region.defaultLaborCost * 0.5).toFixed(2)),
    },
    machine,
  );

  return {
    result,
    cost: Math.round(result.breakdown.totalInternalCost),
    // Redondeado a la centena para que el catálogo no muestre precios como $13.427.
    price: Math.ceil(result.recommendedPrice / 100) * 100,
    materialPricePerKg,
  };
}
