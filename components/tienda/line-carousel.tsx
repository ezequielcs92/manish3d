"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";

type Item = { label: string; href: string; active: boolean };

/** Filtros de línea en una fila deslizable, con flechas cuando no entran todos. */
export function LineCarousel({ items }: { items: Item[] }) {
  const pista = useRef<HTMLDivElement>(null);
  const [puede, setPuede] = useState({ izquierda: false, derecha: false });

  const medir = useCallback(() => {
    const el = pista.current;
    if (!el) return;
    setPuede({
      izquierda: el.scrollLeft > 4,
      derecha: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    const el = pista.current;
    if (!el) return;
    // El filtro elegido siempre a la vista, aunque esté al final de la fila.
    el.querySelector<HTMLElement>("[aria-current='page']")?.scrollIntoView({ block: "nearest", inline: "center" });
    medir();
    const observador = new ResizeObserver(medir);
    observador.observe(el);
    return () => observador.disconnect();
  }, [medir]);

  const mover = (sentido: 1 | -1) => {
    const el = pista.current;
    if (el) el.scrollBy({ left: sentido * el.clientWidth * 0.7, behavior: "smooth" });
  };

  const flecha =
    "absolute top-1/2 z-10 hidden size-10 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-[#18161a] text-xl text-white shadow-lg transition hover:border-[#a772ca] sm:flex";

  return (
    <div className="relative mb-8">
      {puede.izquierda ? (
        <>
          <div className="pointer-events-none absolute inset-y-0 left-0 z-[5] w-16 bg-gradient-to-r from-[#0d0c0f] to-transparent" />
          <button type="button" onClick={() => mover(-1)} aria-label="Ver líneas anteriores" className={`${flecha} -left-2`}>
            ‹
          </button>
        </>
      ) : null}

      <div ref={pista} onScroll={medir} className="no-scrollbar flex snap-x gap-2 overflow-x-auto scroll-smooth pb-2">
        {items.map(({ label, href, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`shrink-0 snap-start rounded-lg border px-5 py-3 text-xs font-bold uppercase tracking-[0.1em] transition ${
              active
                ? "border-[#6f2fa3] bg-[#6f2fa3] text-white"
                : "border-white/10 bg-[#18161a] text-[#aaa6ae] hover:border-white/30 hover:text-white"
            }`}
          >
            {label}
          </Link>
        ))}
      </div>

      {puede.derecha ? (
        <>
          <div className="pointer-events-none absolute inset-y-0 right-0 z-[5] w-16 bg-gradient-to-l from-[#0d0c0f] to-transparent" />
          <button type="button" onClick={() => mover(1)} aria-label="Ver más líneas" className={`${flecha} -right-2`}>
            ›
          </button>
        </>
      ) : null}
    </div>
  );
}
