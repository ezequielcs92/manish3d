import Link from "next/link";
import type { AnalyticsReport, ProductStats } from "@/lib/analytics/report";
import { money } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const PERIODOS = [7, 30, 90];
const tarjeta = "rounded-3xl border border-[#441a66]/8 bg-white p-5 shadow-[0_10px_30px_rgba(68,26,102,0.05)] sm:p-6";

const porcentaje = (parte: number, total: number) => (total ? `${Math.round((parte / total) * 100)}%` : "—");

export default async function AnaliticasPage({ searchParams }: { searchParams: Promise<{ dias?: string }> }) {
  const { dias: pedido } = await searchParams;
  const dias = PERIODOS.includes(Number(pedido)) ? Number(pedido) : 30;

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("analytics_report", { p_days: dias });
  const informe = data as AnalyticsReport | null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8a62ab]">Gestión</p>
          <h1 className="mt-1 text-3xl font-black tracking-tight sm:text-4xl">Analíticas</h1>
        </div>
        <div className="flex gap-2">
          {PERIODOS.map((periodo) => (
            <Link
              key={periodo}
              href={`/admin/analiticas?dias=${periodo}`}
              className={`rounded-xl px-4 py-2 text-sm font-bold ${periodo === dias ? "bg-[#6f2fa3] text-white" : "bg-white text-[#6b6472] hover:bg-[#f1ebf6]"}`}
            >
              {periodo} días
            </Link>
          ))}
        </div>
      </div>

      {error || !informe ? (
        <p className={tarjeta}>
          No se pudo leer el informe. Si todavía no corriste la migración <code>20261216120000_analiticas.sql</code> en
          Supabase, ese es el motivo.
        </p>
      ) : (
        <Informe informe={informe} />
      )}
    </div>
  );
}

function Informe({ informe }: { informe: AnalyticsReport }) {
  const { totales, embudo, pedidos, productos } = informe;

  const pasos = [
    { nombre: "Entraron al sitio", valor: embudo.visitas },
    { nombre: "Vieron un producto", valor: embudo.vio_producto },
    { nombre: "Mostraron interés (carrito o WhatsApp)", valor: embudo.interes },
    { nombre: "Llegaron al checkout", valor: embudo.checkout },
    { nombre: "Hicieron un pedido en la web", valor: embudo.pedido },
  ];

  const sinCompra = productos.filter((p) => !p.carritos && !p.consultas && !p.unidades).slice(0, 10);
  const abandonados = productos.filter((p) => p.carritos > p.unidades).sort((a, b) => b.carritos - a.carritos).slice(0, 10);

  return (
    <>
      <p className="text-sm text-[#6b6472]">
        {informe.primer_evento
          ? `Midiendo desde el ${new Date(informe.primer_evento).toLocaleDateString("es-AR", { timeZone: "America/Argentina/Buenos_Aires" })}. No cuenta las visitas de los equipos que entran al panel.`
          : "Todavía no hay visitas registradas."}
      </p>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Metrica titulo="Visitantes" valor={totales.visitantes} detalle={`${totales.visitas} visitas · ${totales.paginas} páginas`} />
        <Metrica titulo="Consultas por WhatsApp" valor={embudo.consulto_whatsapp} detalle={`${porcentaje(embudo.consulto_whatsapp, embudo.visitas)} de las visitas`} />
        <Metrica titulo="Agregaron al carrito" valor={embudo.agrego_carrito} detalle={`${embudo.carrito_abandonado} sin terminar el pedido`} />
        <Metrica titulo="Pagado en la web" valor={money(Number(pedidos.facturado))} detalle={`${pedidos.pagados} de ${pedidos.creados} pedidos pagados`} />
      </div>

      <section className={tarjeta}>
        <h2 className="text-lg font-black">Embudo de ventas</h2>
        <p className="text-sm text-[#6b6472]">Cuántas visitas llegaron a cada paso. Las ventas cerradas por WhatsApp no se ven acá.</p>
        <ol className="mt-4 space-y-3">
          {pasos.map((paso) => (
            <li key={paso.nombre}>
              <div className="flex justify-between gap-3 text-sm">
                <span className="font-semibold">{paso.nombre}</span>
                <span className="tabular-nums text-[#6b6472]">{paso.valor} · {porcentaje(paso.valor, embudo.visitas)}</span>
              </div>
              <div className="mt-1 h-3 rounded-full bg-[#f1ebf6]">
                <div className="h-3 rounded-full bg-[#6f2fa3]" style={{ width: embudo.visitas ? `${(paso.valor / embudo.visitas) * 100}%` : 0 }} />
              </div>
            </li>
          ))}
        </ol>
      </section>

      <Productos titulo="Productos más vistos" filas={productos.slice(0, 20)} />

      <div className="grid gap-6 xl:grid-cols-2">
        <Productos titulo="Vistos sin interés" nota="Se miran pero nadie los agrega ni consulta: revisar fotos, precio y descripción." filas={sinCompra} corta />
        <Productos titulo="Carrito sin compra" nota="Se agregaron más veces de las que se pagaron." filas={abandonados} corta />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Lista titulo="De dónde llegan" filas={informe.origenes.map((o) => [o.origen, `${o.visitas} · ${porcentaje(o.con_interes, o.visitas)} con interés`])} />
        <Lista titulo="Dispositivo" filas={informe.dispositivos.map((d) => [d.dispositivo, `${d.visitas} · ${porcentaje(d.con_interes, d.visitas)} con interés`])} />
        <Lista titulo="Páginas y líneas" filas={informe.paginas.map((p) => [p.pagina, String(p.vistas)])} />
      </div>
    </>
  );
}

function Metrica({ titulo, valor, detalle }: { titulo: string; valor: string | number; detalle: string }) {
  return (
    <div className={tarjeta}>
      <p className="text-sm font-semibold text-[#6b6472]">{titulo}</p>
      <p className="mt-2 text-3xl font-black tabular-nums">{valor}</p>
      <p className="mt-1 text-xs text-[#6b6472]">{detalle}</p>
    </div>
  );
}

function Productos({ titulo, nota, filas, corta = false }: { titulo: string; nota?: string; filas: ProductStats[]; corta?: boolean }) {
  return (
    <section className={`${tarjeta} min-w-0`}>
      <h2 className="text-lg font-black">{titulo}</h2>
      {nota ? <p className="text-sm text-[#6b6472]">{nota}</p> : null}
      {filas.length ? (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-wide text-[#6b6472]">
              <tr>
                <th className="py-2 pr-3">Producto</th>
                <th className="px-2 text-right">Vistas</th>
                <th className="px-2 text-right">Carrito</th>
                <th className="px-2 text-right">WhatsApp</th>
                {corta ? null : <th className="px-2 text-right">Vendidos</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#441a66]/8">
              {filas.map((p) => (
                <tr key={p.slug}>
                  <td className="py-2 pr-3">
                    <Link href={`/producto/${p.slug}`} target="_blank" className="font-semibold hover:text-[#6f2fa3]">{p.nombre}</Link>
                    <span className="block text-xs text-[#6b6472]">{p.precio === null ? "A consultar" : money(Number(p.precio))} · {p.fotos} fotos</span>
                  </td>
                  <td className="px-2 text-right tabular-nums">{p.vistas}</td>
                  <td className="px-2 text-right tabular-nums">{p.carritos}</td>
                  <td className="px-2 text-right tabular-nums">{p.consultas}</td>
                  {corta ? null : <td className="px-2 text-right tabular-nums">{p.unidades}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="mt-3 rounded-xl bg-[#faf8fc] p-4 text-sm text-[#6b6472]">Sin datos en este período.</p>
      )}
    </section>
  );
}

function Lista({ titulo, filas }: { titulo: string; filas: [string, string][] }) {
  return (
    <section className={`${tarjeta} min-w-0`}>
      <h2 className="text-lg font-black">{titulo}</h2>
      {filas.length ? (
        <ul className="mt-3 divide-y divide-[#441a66]/8 text-sm">
          {filas.map(([nombre, valor]) => (
            <li key={nombre} className="flex justify-between gap-3 py-2">
              <span className="truncate font-semibold">{nombre}</span>
              <span className="shrink-0 tabular-nums text-[#6b6472]">{valor}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-3 rounded-xl bg-[#faf8fc] p-4 text-sm text-[#6b6472]">Sin datos en este período.</p>
      )}
    </section>
  );
}
