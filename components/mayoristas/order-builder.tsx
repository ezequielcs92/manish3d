"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  categoryLabel,
  minQuantity,
  money,
  ORDER_STORAGE_KEY,
  tierRange,
  unitPrice,
  wholesaleCategories,
  type WholesaleAccount,
  type WholesaleProduct,
} from "@/lib/mayoristas/catalog";
import { sendWholesaleOrder } from "@/lib/mayoristas/account-actions";
import { whatsappNumber } from "@/lib/store/contact";

type Saved = { quantities: Record<string, number>; notes: string };

function normalizar(texto: string) {
  return texto.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function leerGuardado(): Partial<Saved> {
  try {
    return JSON.parse(window.localStorage.getItem(ORDER_STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

export function OrderBuilder({
  products,
  minOrder,
  loggedIn,
  account,
}: {
  products: WholesaleProduct[];
  minOrder: number;
  loggedIn: boolean;
  account: WholesaleAccount | null;
}) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [enviado, setEnviado] = useState<number | null>(null);
  const [category, setCategory] = useState("todas");
  const [busqueda, setBusqueda] = useState("");
  const [cargado, setCargado] = useState(false);

  // El pedido en curso se recupera si la tienda vuelve a entrar más tarde.
  useEffect(() => {
    const guardado = leerGuardado();
    /* eslint-disable react-hooks/set-state-in-effect -- localStorage solo existe en el navegador */
    setQuantities(guardado.quantities ?? {});
    setNotes(guardado.notes ?? "");
    setCargado(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  useEffect(() => {
    if (!cargado) return;
    try {
      window.localStorage.setItem(ORDER_STORAGE_KEY, JSON.stringify({ quantities, notes }));
    } catch {
      // Sin almacenamiento (modo privado): el pedido vive mientras la página esté abierta.
    }
  }, [cargado, quantities, notes]);

  const items = useMemo(
    () =>
      products
        .map((product) => {
          const quantity = quantities[product.id] ?? 0;
          const price = unitPrice(product.price_tiers, quantity);
          return { product, quantity, price, subtotal: price ? price * quantity : 0 };
        })
        .filter((item) => item.quantity > 0 && item.price !== null),
    [products, quantities],
  );

  const total = items.reduce((sum, item) => sum + item.subtotal, 0);
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  const falta = Math.max(0, minOrder - total);
  const aprobada = account?.status === "aprobado";
  const puedeEnviar = items.length > 0 && falta === 0 && aprobada && !enviando;

  const categoriasConProductos = wholesaleCategories.filter((item) => products.some((product) => product.category === item.slug));
  // Cada palabra tiene que aparecer en el nombre o la descripción, sin importar tildes ni mayúsculas.
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const visibles = products.filter((product) => {
    if (category !== "todas" && product.category !== category) return false;
    if (!palabras.length) return true;
    const texto = normalizar(`${product.name} ${product.description ?? ""}`);
    return palabras.every((palabra) => texto.includes(palabra));
  });

  function setQuantity(product: WholesaleProduct, value: number) {
    const minimo = minQuantity(product.price_tiers);
    let quantity = Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
    // Por debajo del mínimo del producto no hay precio: se sube al mínimo.
    if (quantity > 0 && quantity < minimo) quantity = minimo;
    setQuantities((actuales) => {
      const siguiente = { ...actuales };
      if (quantity) siguiente[product.id] = quantity;
      else delete siguiente[product.id];
      return siguiente;
    });
  }

  async function enviar() {
    if (!account) return;
    setErrorEnvio(null);
    setEnviando(true);
    // Se abre ya, en el clic: abrirla después de esperar al servidor la bloquea el navegador.
    const ventana = window.open("", "_blank");
    const resultado = await sendWholesaleOrder(
      items.map((item) => ({ product_id: item.product.id, quantity: item.quantity })),
      notes,
    );
    setEnviando(false);

    if ("error" in resultado) {
      ventana?.close();
      setErrorEnvio(resultado.error);
      return;
    }

    const ubicacion = [account.city, account.province].filter(Boolean).join(", ");
    const lineas = items.map((item) => {
      const pvp = item.product.retail_price ? ` · PVP sugerido ${money(item.product.retail_price)}` : "";
      return `- ${item.quantity} x ${item.product.name}: ${money(item.price!)} c/u${pvp} = ${money(item.subtotal)}`;
    });
    const texto = [
      `Hola! Te mando el *pedido mayorista N° ${resultado.number}*.`,
      "",
      `*Tienda:* ${account.store_name}`,
      `*Contacto:* ${account.contact_name} (${account.phone})`,
      `*Ciudad:* ${ubicacion}${account.postal_code ? ` (CP ${account.postal_code})` : ""}`,
      account.address ? `*Dirección:* ${account.address}` : null,
      account.tax_id ? `*CUIT:* ${account.tax_id}` : null,
      "",
      ...lineas,
      "",
      `*Total estimado:* ${money(total)} (${units} unidades)`,
      notes.trim() ? `\n*Notas:* ${notes.trim()}` : null,
    ]
      .filter((linea) => linea !== null)
      .join("\n");
    const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(texto)}`;
    if (ventana) {
      ventana.opener = null;
      ventana.location.href = url;
    } else {
      window.location.assign(url);
    }
    setQuantities({});
    setNotes("");
    setEnviado(resultado.number);
  }

  if (!products.length) {
    return (
      <div className="mx-auto max-w-[90rem] px-4 py-20 text-center sm:px-6 lg:px-10">
        <p className="text-lg font-bold">Estamos cargando el catálogo.</p>
        <p className="mt-2 text-[#b8b5bd]">Mientras tanto, escribinos y te pasamos la lista de precios.</p>
        <a
          href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent("Hola! Quiero la lista de precios mayorista.")}`}
          className="mt-6 inline-flex rounded-lg bg-[#6f2fa3] px-6 py-3 text-sm font-bold transition hover:bg-[#8544b5]"
        >
          Escribir por WhatsApp
        </a>
      </div>
    );
  }

  return (
    <div className="mx-auto grid max-w-[90rem] gap-8 px-4 py-10 pb-28 sm:px-6 lg:grid-cols-[1fr_22rem] lg:px-10 lg:pb-10">
      <div>
        <div className="relative mb-4">
          <input
            type="search"
            value={busqueda}
            onChange={(evento) => setBusqueda(evento.target.value)}
            placeholder="Buscar productos (ej.: reno, lámpara, señalador)"
            aria-label="Buscar productos"
            className="w-full rounded-xl border border-white/15 bg-[#151317] px-4 py-3 pl-11 text-sm outline-none placeholder:text-[#8f8b94] focus:border-[#a772ca]"
          />
          <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-[#8f8b94]" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </div>

        {categoriasConProductos.length > 1 ? (
          <div className="no-scrollbar mb-6 flex gap-2 overflow-x-auto">
            {[{ slug: "todas", label: "Todos" }, ...categoriasConProductos].map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => setCategory(item.slug)}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition ${
                  category === item.slug ? "bg-[#6f2fa3] text-white" : "border border-white/15 text-[#b8b5bd] hover:text-white"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        ) : null}

        {!visibles.length ? (
          <p className="rounded-2xl border border-white/10 bg-[#151317] p-8 text-center text-sm text-[#b8b5bd]">
            No encontramos productos{busqueda.trim() ? ` para “${busqueda.trim()}”` : ""}.{" "}
            <button
              type="button"
              onClick={() => {
                setBusqueda("");
                setCategory("todas");
              }}
              className="font-bold text-[#d4b3ea] underline"
            >
              Ver todos
            </button>
          </p>
        ) : null}

        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
          {visibles.map((product) => {
            const quantity = quantities[product.id] ?? 0;
            const price = unitPrice(product.price_tiers, quantity);
            const minimo = minQuantity(product.price_tiers);
            return (
              <article key={product.id} className="flex flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#151317]">
                <div className="relative aspect-square bg-[#1d1a21]">
                  {product.images[0] ? (
                    <Image src={product.images[0]} alt={product.name} fill className="object-cover" sizes="(min-width: 1280px) 25vw, (min-width: 640px) 45vw, 100vw" unoptimized />
                  ) : (
                    <div className="flex h-full items-center justify-center text-sm text-[#8f8b94]">Foto próximamente</div>
                  )}
                  <span className="absolute left-3 top-3 rounded-full bg-[#0d0c0f]/80 px-3 py-1 text-[0.68rem] font-bold uppercase tracking-wider text-[#d4b3ea] backdrop-blur">
                    {categoryLabel(product.category)}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-5">
                  <h2 className="text-lg font-black leading-tight">{product.name}</h2>
                  {product.description ? <p className="mt-2 line-clamp-3 text-sm text-[#b8b5bd]">{product.description}</p> : null}

                  <table className="mt-4 w-full text-sm">
                    <tbody>
                      {product.price_tiers.map((tier, index) => {
                        const activa = price === tier.price && quantity >= tier.min;
                        return (
                          <tr key={tier.min} className={activa ? "text-[#d4b3ea]" : "text-[#b8b5bd]"}>
                            <td className="py-1">{tierRange(product.price_tiers, index)}</td>
                            <td className={`py-1 text-right tabular-nums ${activa ? "font-black" : "font-semibold"}`}>
                              {money(tier.price)} c/u
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  {product.retail_price ? (
                    <p className="mt-1 flex justify-between text-xs text-[#8f8b94]">
                      <span>PVP sugerido</span>
                      <span className="tabular-nums">{money(product.retail_price)}</span>
                    </p>
                  ) : null}

                  <div className="mt-auto pt-5">
                    {quantity ? (
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center rounded-lg border border-white/15">
                          <button
                            type="button"
                            aria-label="Restar"
                            onClick={() => setQuantity(product, quantity - 1 < minimo ? 0 : quantity - 1)}
                            className="px-3 py-2 text-lg font-bold text-[#b8b5bd] hover:text-white"
                          >
                            −
                          </button>
                          <input
                            type="number"
                            inputMode="numeric"
                            min={0}
                            value={quantity}
                            aria-label={`Unidades de ${product.name}`}
                            onChange={(evento) => setQuantity(product, Number(evento.target.value))}
                            className="w-14 bg-transparent text-center font-bold tabular-nums outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
                          />
                          <button
                            type="button"
                            aria-label="Sumar"
                            onClick={() => setQuantity(product, quantity + 1)}
                            className="px-3 py-2 text-lg font-bold text-[#b8b5bd] hover:text-white"
                          >
                            +
                          </button>
                        </div>
                        <p className="text-right font-black tabular-nums">{price ? money(price * quantity) : ""}</p>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setQuantity(product, minimo)}
                        className="w-full rounded-lg bg-[#6f2fa3] px-4 py-3 text-sm font-bold transition hover:bg-[#8544b5]"
                      >
                        Agregar {minimo > 1 ? `(mín. ${minimo} u.)` : ""}
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>

      <aside id="pedido" className="scroll-mt-6 lg:sticky lg:top-6 lg:self-start">
        <div className="rounded-2xl border border-white/10 bg-[#151317] p-6">
          <h2 className="text-xl font-black">Tu pedido</h2>

          {items.length ? (
            <ul className="mt-4 divide-y divide-white/10 text-sm">
              {items.map((item) => (
                <li key={item.product.id} className="flex justify-between gap-3 py-2.5">
                  <span>
                    <span className="font-bold">{item.quantity} ×</span> {item.product.name}
                    <span className="block text-xs text-[#8f8b94]">
                      {money(item.price!)} c/u
                      {item.product.retail_price ? ` · PVP ${money(item.product.retail_price)}` : ""}
                    </span>
                  </span>
                  <span className="shrink-0 font-bold tabular-nums">{money(item.subtotal)}</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-4 rounded-xl bg-white/5 p-5 text-center text-sm text-[#b8b5bd]">
              Todavía no agregaste productos.
            </p>
          )}

          <div className="mt-4 flex items-baseline justify-between border-t border-white/10 pt-4">
            <span className="text-sm text-[#b8b5bd]">Total estimado</span>
            <span className="text-2xl font-black tabular-nums">{money(total)}</span>
          </div>

          {minOrder > 0 ? (
            <div className="mt-3">
              <div className="h-1.5 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-[#a772ca] transition-all" style={{ width: `${Math.min(100, (total / minOrder) * 100)}%` }} />
              </div>
              <p className="mt-2 text-xs text-[#b8b5bd]">
                {falta ? `Te faltan ${money(falta)} para el pedido mínimo de ${money(minOrder)}.` : "Llegaste al pedido mínimo."}
              </p>
            </div>
          ) : null}

          {enviado ? (
            <p className="mt-5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-300">
              Pedido N° {enviado} enviado. Lo tenés en <Link href="/cuenta" className="underline">tu cuenta</Link>.
            </p>
          ) : null}

          {account ? (
            <p className="mt-5 text-xs text-[#8f8b94]">
              Para <span className="font-bold text-white">{account.store_name}</span> · {account.city}.{" "}
              <Link href="/cuenta" className="underline hover:text-white">
                Cambiar datos
              </Link>
            </p>
          ) : null}

          <textarea
            value={notes}
            onChange={(evento) => setNotes(evento.target.value)}
            rows={2}
            placeholder="Notas (colores, plazos, envío…)"
            aria-label="Notas"
            className="mt-3 w-full resize-y rounded-lg border border-white/15 bg-transparent px-4 py-3 text-sm outline-none placeholder:text-[#8f8b94] focus:border-[#a772ca]"
          />

          {!loggedIn ? (
            <Link
              href="/ingresar"
              className="mt-4 block w-full rounded-lg bg-[#6f2fa3] px-4 py-3.5 text-center text-sm font-black transition hover:bg-[#8544b5]"
            >
              Ingresá para enviar el pedido
            </Link>
          ) : !account ? (
            <Link
              href="/cuenta"
              className="mt-4 block w-full rounded-lg bg-[#6f2fa3] px-4 py-3.5 text-center text-sm font-black transition hover:bg-[#8544b5]"
            >
              Completá los datos de tu tienda
            </Link>
          ) : (
            <button
              type="button"
              disabled={!puedeEnviar}
              onClick={enviar}
              className="mt-4 w-full rounded-lg bg-[#25d366] px-4 py-3.5 text-sm font-black text-[#0d0c0f] transition hover:bg-[#3ee07a] disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-[#8f8b94]"
            >
              {enviando ? "Guardando pedido…" : "Enviar pedido por WhatsApp"}
            </button>
          )}
          {account && !aprobada ? (
            <p className="mt-2 text-center text-xs text-[#8f8b94]">
              {account.status === "pendiente"
                ? "Tu cuenta está pendiente de aprobación: podés armar la lista y la enviás cuando la aprobemos."
                : "Tu cuenta no está aprobada para enviar pedidos."}
            </p>
          ) : null}
          {errorEnvio ? (
            <p className="mt-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-300">{errorEnvio}</p>
          ) : null}
          {items.length ? (
            <button type="button" onClick={() => setQuantities({})} className="mt-3 w-full text-xs font-semibold text-[#8f8b94] hover:text-white">
              Vaciar pedido
            </button>
          ) : null}
        </div>
      </aside>

      {/* En el celular, el resumen queda abajo de todo: esta barra lo tiene siempre a mano. */}
      {items.length ? (
        <a
          href="#pedido"
          className="fixed inset-x-4 bottom-4 z-40 flex items-center justify-between rounded-xl bg-[#6f2fa3] px-5 py-4 font-bold shadow-[0_18px_45px_rgba(0,0,0,0.5)] lg:hidden"
        >
          <span>
            {units} u. · {money(total)}
          </span>
          <span>Ver pedido →</span>
        </a>
      ) : null}
    </div>
  );
}
