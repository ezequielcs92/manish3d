/**
 * El costo vive en product_costs (privada) y llega embebido en la consulta de
 * products. PostgREST lo devuelve como objeto por ser uno a uno, pero se
 * acepta también un arreglo por si cambia la relación.
 */
export function costoEmbebido(embebido: unknown): number | null {
  const fila = Array.isArray(embebido) ? embebido[0] : embebido;
  const cost = (fila as { cost?: unknown } | null | undefined)?.cost;
  return cost === null || cost === undefined ? null : Number(cost);
}
