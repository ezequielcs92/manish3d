/** Forma de la respuesta de la función `analytics_report` de Postgres. */
export type ProductStats = {
  slug: string;
  nombre: string;
  linea: string | null;
  precio: number | null;
  fotos: number;
  vistas: number;
  visitantes: number;
  carritos: number;
  consultas: number;
  unidades: number;
  importe: number;
};

export type AnalyticsReport = {
  dias: number;
  primer_evento: string | null;
  totales: { visitantes: number; visitas: number; paginas: number; instagram: number };
  embudo: {
    visitas: number;
    vio_producto: number;
    interes: number;
    agrego_carrito: number;
    consulto_whatsapp: number;
    checkout: number;
    pedido: number;
    carrito_abandonado: number;
  };
  pedidos: { creados: number; pagados: number; facturado: number };
  productos: ProductStats[];
  origenes: { origen: string; visitas: number; con_interes: number }[];
  dispositivos: { dispositivo: string; visitas: number; con_interes: number }[];
  paginas: { pagina: string; vistas: number }[];
};
