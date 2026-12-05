"use client";

import { useEffect, useMemo, useState } from "react";
import { slugify } from "@/lib/admin/slug";
import { uploadProductImage } from "@/lib/admin/upload-image";
import { defaultMachines, materials, type TariffSettings } from "@/lib/calculadora/model";
import { materialFromFilament, quotePrint } from "@/lib/calculadora/quote";
import { money } from "@/lib/format";
import { WholesalePriceHint } from "./wholesale-price-hint";
import {
  formatDuration,
  MW_MESSAGE_SOURCE,
  MW_PAGE_SOURCE,
  parseMakerWorldImport,
  type MakerWorldImport,
  type MakerWorldProfile,
} from "@/lib/makerworld/import";
import { ProductForm, type ProductDraft, type ProductSource } from "./product-form";

const campo =
  "w-full rounded-xl border border-[#441a66]/15 bg-white px-4 py-3 text-sm outline-none transition focus:border-[#8a62ab] focus:ring-2 focus:ring-[#8a62ab]/25";
const etiqueta = "mb-1.5 block text-sm font-bold text-[#10091b]";
const tarjeta = "rounded-2xl border border-[#441a66]/8 bg-white p-6 shadow-[0_10px_30px_rgba(16,9,27,0.05)]";

/** La máquina por defecto del taller, la misma que arranca la calculadora. */
const MAQUINA_TALLER = "anycubic_kobra_x";

async function dataUrlAFile(dataUrl: string, nombre: string) {
  const blob = await (await fetch(dataUrl)).blob();
  return new File([blob], nombre, { type: blob.type });
}

/**
 * Recibe lo que manda la extensión de Chrome por postMessage. La página avisa
 * que está lista hasta que la extensión responde: así no importa cuál de las
 * dos termina de cargar primero.
 */
function useMakerWorldPayload() {
  const [payload, setPayload] = useState<MakerWorldImport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [esperando, setEsperando] = useState(true);

  useEffect(() => {
    let recibido = false;

    function alRecibir(evento: MessageEvent) {
      if (evento.source !== window || evento.origin !== window.location.origin) return;
      const data = evento.data as { source?: string; payload?: unknown; error?: string } | null;
      if (data?.source !== MW_MESSAGE_SOURCE) return;
      recibido = true;
      if (data.error) {
        setError(data.error);
        return;
      }
      const parsed = parseMakerWorldImport(data.payload);
      if (parsed) setPayload(parsed);
      else setError("Los datos que llegaron de MakerWorld no tienen el formato esperado. Actualizá la extensión.");
    }

    window.addEventListener("message", alRecibir);
    const ping = () => {
      if (!recibido) window.postMessage({ source: MW_PAGE_SOURCE, type: "ready" }, window.location.origin);
    };
    ping();
    const intervalo = window.setInterval(ping, 500);
    const corte = window.setTimeout(() => {
      window.clearInterval(intervalo);
      setEsperando(false);
    }, 6000);

    return () => {
      window.removeEventListener("message", alRecibir);
      window.clearInterval(intervalo);
      window.clearTimeout(corte);
    };
  }, []);

  return { payload, error, esperando: esperando && !payload && !error };
}

export function MakerWorldImporter({ tariff }: { tariff: TariffSettings }) {
  const { payload, error, esperando } = useMakerWorldPayload();

  if (payload) return <Configurador key={payload.importId || payload.url} data={payload} tariff={tariff} />;

  return (
    <section className={`${tarjeta} max-w-2xl`}>
      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{error}</p>
      ) : esperando ? (
        <p className="text-sm font-semibold text-[#6f2fa3]">Esperando los datos de la extensión…</p>
      ) : (
        <div className="space-y-3 text-sm text-[#545454]">
          <h2 className="text-lg font-black text-[#10091b]">No llegaron datos de MakerWorld</h2>
          <p>Esta pantalla se abre sola desde la extensión. Para importar un modelo:</p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Abrí el modelo en makerworld.com.</li>
            <li>Tocá el botón violeta “Importar a Manish 3D” abajo a la derecha.</li>
            <li>Se abre esta pantalla con los perfiles de impresión para elegir.</li>
          </ol>
          <p>
            Si no ves el botón, la extensión no está instalada: está en la carpeta <code>extension/makerworld</code> del
            repositorio, con las instrucciones en su README.
          </p>
        </div>
      )}
    </section>
  );
}

function Configurador({ data, tariff }: { data: MakerWorldImport; tariff: TariffSettings }) {
  const inicial = data.profiles.find((p) => p.id === data.selectedProfileId) ?? data.profiles[0];
  const [perfilId, setPerfilId] = useState(inicial.id);
  const perfil = data.profiles.find((p) => p.id === perfilId) ?? inicial;

  const [material, setMaterial] = useState(materialFromFilament(inicial.filament));
  const [maquina, setMaquina] = useState(MAQUINA_TALLER);
  const [precioKg, setPrecioKg] = useState<number | null>(null);
  const [fotosElegidas, setFotosElegidas] = useState(() => data.images.map((_, i) => i < 4));
  // Placas elegidas por perfil; si un perfil no figura, se usan todas.
  const [placasPorPerfil, setPlacasPorPerfil] = useState<Record<number, number[]>>({});
  const placasElegidas = placasPorPerfil[perfil.id] ?? perfil.platesDetail.map((placa) => placa.index);
  const setPlacasElegidas = (cambio: (actual: number[]) => number[]) =>
    setPlacasPorPerfil((mapa) => ({
      ...mapa,
      [perfil.id]: cambio(mapa[perfil.id] ?? perfil.platesDetail.map((placa) => placa.index)),
    }));
  // Cantidad de unidades de cada perfil: con más de una pieza en total es un pack.
  const [cantidades, setCantidades] = useState<Record<number, number>>({ [inicial.id]: 1 });
  const [armadoMin, setArmadoMin] = useState(5);

  // Un perfil puede traer placas que son partes de la misma pieza (se suman) o
  // versiones distintas (monocolor, full color…): se elige cuáles se imprimen.
  const [impresora, setImpresora] = useState<string | null>(inicial.printer);
  const variante = perfil.variants.find((v) => v.printer === impresora) ?? null;
  const placas = variante?.plates ?? perfil.platesDetail;
  const totalDe = (lista: { seconds: number; grams: number }[]) => ({
    seconds: lista.reduce((t, x) => t + x.seconds, 0),
    grams: lista.reduce((t, x) => t + x.grams, 0),
  });
  // La que muestra MakerWorld en la página: la más rápida de todas.
  const masRapida = [...perfil.variants].sort((x, y) => totalDe(x.plates).seconds - totalDe(y.plates).seconds)[0]?.printer ?? null;
  const placasUsadas = placas.filter((placa) => placasElegidas.includes(placa.index));
  const segundos = placas.length ? placasUsadas.reduce((t, placa) => t + placa.seconds, 0) : perfil.seconds;
  const gramos = placas.length ? placasUsadas.reduce((t, placa) => t + placa.grams, 0) : perfil.grams;
  const sinPlacas = placas.length > 0 && placasUsadas.length === 0;

  /** Tiempo y peso de una unidad de un perfil con la impresora y placas elegidas. */
  const unidadDe = (p: MakerWorldProfile) => {
    if (p.id === perfil.id) return { seconds: segundos, grams: gramos };
    const lista = p.variants.find((v) => v.printer === impresora)?.plates ?? p.platesDetail;
    const elegidas = placasPorPerfil[p.id];
    if (!lista.length) return { seconds: p.seconds, grams: p.grams };
    return totalDe(elegidas ? lista.filter((placa) => elegidas.includes(placa.index)) : lista);
  };
  const enPack = data.profiles.filter((p) => (cantidades[p.id] ?? 0) > 0);
  const piezas = enPack.reduce((t, p) => t + (cantidades[p.id] ?? 0), 0);
  const esPack = piezas > 1;
  const totalSegundos = enPack.reduce((t, p) => t + unidadDe(p).seconds * (cantidades[p.id] ?? 0), 0);
  const totalGramos = enPack.reduce((t, p) => t + unidadDe(p).grams * (cantidades[p.id] ?? 0), 0);
  const descripcionPack = enPack.map((p) => `${cantidades[p.id]}× ${p.title}`).join(" + ");

  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [draft, setDraft] = useState<ProductDraft | null>(null);
  const [source, setSource] = useState<ProductSource | null>(null);

  const cotizacion = useMemo(
    () =>
      quotePrint({
        seconds: totalSegundos,
        grams: totalGramos,
        pieces: Math.max(1, piezas),
        assemblyMinutesPerPiece: armadoMin,
        material,
        machineId: maquina,
        materialPricePerKg: precioKg ?? undefined,
        tariff,
      }),
    [totalSegundos, totalGramos, piezas, armadoMin, material, maquina, precioKg, tariff],
  );
  const [precioManual, setPrecioManual] = useState<string>("");
  const precioFinal = Number(precioManual) > 0 ? Number(precioManual) : cotizacion.price;
  const margen = precioFinal - cotizacion.cost;

  async function cargarEnFormulario() {
    setCargando(true);
    setErrorCarga(null);
    try {
      const carpeta = slugify(data.title) || `makerworld-${data.modelId}`;
      const elegidas = data.images.filter((_, i) => fotosElegidas[i]);
      const urls: string[] = [];
      for (const [i, img] of elegidas.entries()) {
        const archivo = await dataUrlAFile(img.dataUrl, `${carpeta}-${i + 1}`);
        urls.push(await uploadProductImage(archivo, carpeta));
      }

      setSource({
        // Con el perfil en el hash, MakerWorld abre directo el perfil con el que se calculó el precio.
        // Un pack usa varios perfiles: el link va al modelo y el detalle queda en el título.
        source_url: esPack && enPack.length > 1 ? data.url : `${data.url}#profileId-${enPack[0]?.id ?? perfil.id}`,
        profile_id: enPack.length === 1 ? enPack[0].id : null,
        profile_title: esPack
          ? `Pack: ${descripcionPack}`
          : placas.length > 1 && placasUsadas.length < placas.length
            ? `${perfil.title} · placas: ${placasUsadas.map((placa) => placa.name).join(", ")}`
            : perfil.title,
        print_seconds: Math.round(totalSegundos),
        print_grams: totalGramos,
      });
      setDraft({
        name: data.title,
        description: "",
        price: precioFinal,
        cost: cotizacion.cost,
        weight_grams: Math.round(totalGramos),
        images: urls,
        // Como toda alta nueva, entra visible; se puede desmarcar antes de guardar.
        active: true,
      });
    } catch (e) {
      setErrorCarga(e instanceof Error ? e.message : "No se pudieron subir las fotos.");
    } finally {
      setCargando(false);
    }
  }

  if (draft) {
    return (
      <div className="space-y-4">
        <p className="rounded-xl bg-[#f1ebf6] px-4 py-3 text-sm text-[#6f2fa3]">
          Datos de <strong>{data.title}</strong> cargados. Elegí la línea, revisá nombre y descripción, y guardá: se
          publica en la tienda al guardar. Si todavía no querés mostrarlo, desmarcá “Visible en la tienda”.
        </p>
        <ProductForm draft={draft} source={source} />
      </div>
    );
  }

  const b = cotizacion.result.breakdown;

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1.3fr_1fr]">
      <div className="space-y-6">
        <section className={tarjeta}>
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-black text-[#10091b]">{data.title}</h2>
              <p className="mt-1 text-sm text-[#6b6472]">
                {data.creator ? `De ${data.creator} · ` : ""}
                <a href={data.url} target="_blank" rel="noreferrer noopener" className="font-bold text-[#6f2fa3] hover:underline">
                  Ver en MakerWorld
                </a>
              </p>
            </div>
          </div>
        </section>

        <section className={tarjeta}>
          <h2 className="text-lg font-black">Perfil de impresión</h2>
          <div className="mt-4 space-y-2">
            {data.profiles.map((p) => (
              <label
                key={p.id}
                className="flex cursor-pointer items-center justify-between gap-4 rounded-xl border border-[#441a66]/15 px-4 py-3 text-sm has-[:checked]:border-[#6f2fa3] has-[:checked]:bg-[#f1ebf6]"
              >
                <span className="flex items-center gap-3">
                  <input
                    type="radio"
                    name="perfil"
                    checked={p.id === perfilId}
                    onChange={() => {
                      setPerfilId(p.id);
                      if (!p.variants.some((v) => v.printer === impresora)) setImpresora(p.printer);
                      // Sin pack, elegir un perfil es cotizar ese: la única unidad pasa a él.
                      // Armando un pack, tocar un perfil solo sirve para ver sus placas.
                      if (piezas <= 1) setCantidades({ [p.id]: 1 });
                      setMaterial(materialFromFilament(p.filament));
                      setPrecioManual("");
                    }}
                    className="accent-[#6f2fa3]"
                  />
                  <span>
                    <span className="block font-bold text-[#10091b]">{p.title}</span>
                    <span className="text-xs text-[#6b6472]">
                      {p.filament ?? "Filamento sin dato"}
                      {p.colors > 1 ? ` · ${p.colors} colores` : ""}
                      {p.needAms ? " · necesita AMS" : ""}
                      {p.plates > 1 ? ` · ${p.plates} placas` : ""}
                    </span>
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-3">
                  <span className="text-right text-xs font-bold text-[#441a66]">
                    {formatDuration(p.seconds)}
                    <br />
                    {Math.round(p.grams)} g
                  </span>
                  <span className="flex flex-col items-center text-[10px] font-bold uppercase text-[#8b8490]">
                    Unid.
                    <input
                      type="number"
                      min="0"
                      max="50"
                      aria-label={`Unidades de ${p.title}`}
                      value={cantidades[p.id] ?? 0}
                      onChange={(e) => {
                        const n = Math.max(0, Math.min(50, Math.round(Number(e.target.value) || 0)));
                        setCantidades((actual) => ({ ...actual, [p.id]: n }));
                        setPrecioManual("");
                      }}
                      className="w-14 rounded-lg border border-[#441a66]/15 bg-white px-2 py-1 text-center text-sm font-bold text-[#10091b] outline-none focus:border-[#8a62ab]"
                    />
                  </span>
                </span>
              </label>
            ))}
          </div>
          <p className="mt-2 text-xs text-[#8b8490]">
            Para armar un pack, poné cuántas unidades de cada perfil lleva (por ejemplo 4 fantasmas y 1 Pac-Man). Tocá un
            perfil para elegir sus placas.
          </p>
          {esPack ? (
            <p className="mt-3 rounded-xl bg-[#f1ebf6] px-4 py-3 text-sm text-[#441a66]">
              <strong>Pack de {piezas} piezas:</strong> {descripcionPack}
              <br />
              Total: {formatDuration(totalSegundos)} · {Math.round(totalGramos)} g
            </p>
          ) : piezas === 0 ? (
            <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">
              Poné al menos una unidad en algún perfil.
            </p>
          ) : null}
          {placas.length > 1 ? (
            <div className="mt-4 rounded-xl bg-[#faf8fc] p-4">
              <p className="text-sm font-bold text-[#10091b]">Placas de este perfil</p>
              <p className="mt-0.5 text-xs text-[#6b6472]">
                Si son partes de la misma pieza, dejalas todas. Si son versiones distintas (monocolor, full color…), dejá
                solo la que vas a vender.
              </p>
              <div className="mt-3 space-y-1.5">
                {placas.map((placa) => (
                  <label key={placa.index} className="flex cursor-pointer items-center justify-between gap-3 text-sm">
                    <span className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={placasElegidas.includes(placa.index)}
                        onChange={(e) => {
                          setPrecioManual("");
                          setPlacasElegidas((actual) =>
                            e.target.checked ? [...actual, placa.index] : actual.filter((i) => i !== placa.index),
                          );
                        }}
                        className="accent-[#6f2fa3]"
                      />
                      {placa.name}
                    </span>
                    <span className="shrink-0 text-xs font-bold text-[#441a66]">
                      {formatDuration(placa.seconds)} · {Math.round(placa.grams)} g
                    </span>
                  </label>
                ))}
              </div>
              <p className="mt-3 border-t border-[#441a66]/10 pt-2 text-right text-xs font-bold text-[#10091b]">
                Total elegido: {formatDuration(segundos)} · {Math.round(gramos)} g
              </p>
            </div>
          ) : null}
          {perfil.variants.length > 1 ? (
            <div className="mt-4">
              <label htmlFor="mw-impresora" className={etiqueta}>
                Tiempos según la impresora
              </label>
              <select
                id="mw-impresora"
                value={impresora ?? ""}
                onChange={(e) => {
                  setImpresora(e.target.value);
                  setPrecioManual("");
                }}
                className={campo}
              >
                {[...perfil.variants]
                  .sort((x, y) => totalDe(x.plates).seconds - totalDe(y.plates).seconds)
                  .map((v) => {
                    const t = totalDe(v.plates);
                    return (
                      <option key={v.printer} value={v.printer}>
                        {v.printer} · {v.singleNozzle ? "un pico" : "varios picos"} · {formatDuration(t.seconds)} ·{" "}
                        {Math.round(t.grams)} g{v.printer === masRapida ? " (la que muestra MakerWorld)" : ""}
                      </option>
                    );
                  })}
              </select>
            </div>
          ) : null}
          <p className="mt-3 text-xs text-[#8b8490]">
            {variante && !variante.singleNozzle
              ? `La ${variante.printer} tiene varios picos o cabezales: casi no purga entre colores, así que tarda menos que una impresora de un solo pico como la Kobra X.`
              : `Tiempos de una Bambu Lab ${variante?.printer ?? perfil.printer ?? ""} de un solo pico, como la Kobra X: incluyen las purgas de cada cambio de color.`}
          </p>
        </section>

        {data.images.length ? (
          <section className={tarjeta}>
            <h2 className="text-lg font-black">Fotos</h2>
            <p className="mt-1 text-xs text-[#8b8490]">
              Son del autor. Sirven para arrancar, pero lo ideal es reemplazarlas por fotos de tu impresión.
            </p>
            <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-4">
              {data.images.map((img, i) => (
                <label
                  key={i}
                  className="relative cursor-pointer overflow-hidden rounded-xl border-2 border-transparent has-[:checked]:border-[#6f2fa3]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element -- data URL local, no pasa por el optimizador */}
                  <img src={img.dataUrl} alt={img.name} className="aspect-square w-full object-cover" />
                  <input
                    type="checkbox"
                    checked={fotosElegidas[i] ?? false}
                    onChange={(e) =>
                      setFotosElegidas((actual) => actual.map((v, j) => (j === i ? e.target.checked : v)))
                    }
                    className="absolute left-2 top-2 size-4 accent-[#6f2fa3]"
                  />
                </label>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <div className="space-y-6">
        <section className={tarjeta}>
          <h2 className="text-lg font-black">Precio</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mw-material" className={etiqueta}>
                Material
              </label>
              <select id="mw-material" value={material} onChange={(e) => setMaterial(e.target.value)} className={campo}>
                {Object.keys(materials).map((m) => (
                  <option key={m}>{m}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="mw-kg" className={etiqueta}>
                Filamento ($/kg)
              </label>
              <input
                id="mw-kg"
                type="number"
                min="0"
                value={precioKg ?? cotizacion.materialPricePerKg}
                onChange={(e) => setPrecioKg(Number(e.target.value) || 0)}
                className={campo}
              />
            </div>
            <div>
              <label htmlFor="mw-armado" className={etiqueta}>
                Armado por pieza (min)
              </label>
              <input
                id="mw-armado"
                type="number"
                min="0"
                value={armadoMin}
                onChange={(e) => {
                  setArmadoMin(Math.max(0, Number(e.target.value) || 0));
                  setPrecioManual("");
                }}
                className={campo}
              />
            </div>
            <div>
              <label htmlFor="mw-maquina" className={etiqueta}>
                Impresora
              </label>
              <select id="mw-maquina" value={maquina} onChange={(e) => setMaquina(e.target.value)} className={campo}>
                {defaultMachines.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <dl className="mt-5 space-y-1.5 text-sm">
            {[
              ["Filamento", b.materialCost],
              ["Luz", b.machineElectricity],
              ["Desgaste y mantenimiento", b.machineDepreciation + b.machineMaintenance],
              ["Riesgo de falla", b.riskCost],
            ].map(([nombre, valor]) => (
              <div key={nombre as string} className="flex justify-between text-[#6b6472]">
                <dt>{nombre}</dt>
                <dd>{money(valor as number)}</dd>
              </div>
            ))}
            <div className="flex justify-between border-t border-[#441a66]/10 pt-1.5 font-bold text-[#10091b]">
              <dt>Costo interno</dt>
              <dd>{money(cotizacion.cost)}</dd>
            </div>
          </dl>

          <div className="mt-5 rounded-xl bg-[#faf8fc] p-4">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-[#8a62ab]">Opciones de precio</p>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {cotizacion.options.map((opcion) => {
                const elegida = opcion.price === precioFinal;
                const margenOpcion = opcion.price > 0 ? Math.round(((opcion.price - cotizacion.cost) / opcion.price) * 100) : 0;
                return (
                  <button
                    key={opcion.id}
                    type="button"
                    title={opcion.hint}
                    onClick={() => setPrecioManual(opcion.id === "recomendado" ? "" : String(opcion.price))}
                    className={`rounded-xl border px-3 py-2.5 text-left transition ${
                      elegida
                        ? "border-[#6f2fa3] bg-white shadow-[0_6px_20px_rgba(111,47,163,0.15)]"
                        : "border-[#441a66]/10 bg-white/60 hover:border-[#8a62ab]"
                    }`}
                  >
                    <span className="block text-xs font-bold text-[#8a62ab]">{opcion.label}</span>
                    <span className="block text-lg font-black text-[#441a66]">{money(opcion.price)}</span>
                    <span className="block text-xs text-[#6b6472]">Margen {margenOpcion}%</span>
                  </button>
                );
              })}
            </div>
            <label htmlFor="mw-precio" className={`${etiqueta} mt-4`}>
              Precio de venta
            </label>
            <input
              id="mw-precio"
              type="number"
              min="1"
              placeholder={String(cotizacion.price)}
              value={precioManual}
              onChange={(e) => setPrecioManual(e.target.value)}
              className={campo}
            />
            <p className={`mt-2 text-sm font-bold ${margen > 0 ? "text-emerald-700" : "text-red-700"}`}>
              Margen {money(margen)} ({precioFinal > 0 ? Math.round((margen / precioFinal) * 100) : 0}%)
            </p>
          </div>

          <div className="mt-4">
            <WholesalePriceHint finalPrice={precioFinal} cost={cotizacion.cost} />
          </div>
        </section>

        {errorCarga ? (
          <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{errorCarga}</p>
        ) : null}

        <button
          type="button"
          onClick={cargarEnFormulario}
          disabled={cargando || sinPlacas || piezas === 0}
          className="w-full rounded-xl bg-[#6f2fa3] px-6 py-3 text-sm font-bold text-white shadow-[0_10px_30px_rgba(111,47,163,0.3)] transition hover:bg-[#8544b5] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {cargando ? "Subiendo fotos…" : "Cargar como producto"}
        </button>
      </div>
    </div>
  );
}
