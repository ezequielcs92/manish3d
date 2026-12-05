"use client";

import Image from "next/image";
import { useRef, useState } from "react";

/** Foto grande con flechas, deslizamiento en celular y miniaturas para ver todas las fotos del producto. */
export function ProductGallery({ images, name, label }: { images: string[]; name: string; label: string }) {
  const [actual, setActual] = useState(0);
  const inicioToque = useRef<number | null>(null);
  const total = images.length;

  const ir = (indice: number) => setActual((indice + total) % total);

  return (
    <div className="min-w-0">
      <div
        className="relative min-h-[30rem] overflow-hidden rounded-2xl bg-[#171519] shadow-[0_30px_100px_rgba(0,0,0,0.28)] lg:min-h-[38rem]"
        onTouchStart={(evento) => {
          inicioToque.current = evento.touches[0].clientX;
        }}
        onTouchEnd={(evento) => {
          if (inicioToque.current === null || total < 2) return;
          const distancia = evento.changedTouches[0].clientX - inicioToque.current;
          if (Math.abs(distancia) > 40) ir(actual + (distancia < 0 ? 1 : -1));
          inicioToque.current = null;
        }}
      >
        {images.map((src, indice) => (
          <Image
            key={src}
            src={src}
            alt={total > 1 ? `${name} — foto ${indice + 1} de ${total}` : name}
            fill
            sizes="(max-width: 1024px) 100vw, 45vw"
            className={`object-cover transition-opacity duration-300 ${indice === actual ? "opacity-100" : "opacity-0"}`}
            priority={indice === 0}
            unoptimized
          />
        ))}

        {total > 1 ? (
          <>
            <button
              type="button"
              onClick={() => ir(actual - 1)}
              aria-label="Foto anterior"
              className="absolute left-4 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-2xl text-white backdrop-blur transition hover:bg-black/70"
            >
              ‹
            </button>
            <button
              type="button"
              onClick={() => ir(actual + 1)}
              aria-label="Foto siguiente"
              className="absolute right-4 top-1/2 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/45 text-2xl text-white backdrop-blur transition hover:bg-black/70"
            >
              ›
            </button>
            <span className="absolute right-6 top-6 rounded-lg bg-black/40 px-3 py-1 text-xs font-bold tabular-nums text-white backdrop-blur">
              {actual + 1} / {total}
            </span>
          </>
        ) : null}

        <span className="absolute bottom-6 left-6 rounded-lg bg-black/30 px-4 py-2 text-sm font-bold uppercase tracking-[0.28em] text-white backdrop-blur">
          {label}
        </span>
      </div>

      {total > 1 ? (
        <div className="no-scrollbar mt-4 flex gap-3 overflow-x-auto pb-1">
          {images.map((src, indice) => (
            <button
              key={src}
              type="button"
              onClick={() => setActual(indice)}
              aria-label={`Ver foto ${indice + 1}`}
              aria-current={indice === actual ? "true" : undefined}
              className={`relative size-20 shrink-0 overflow-hidden rounded-xl border-2 transition sm:size-24 ${
                indice === actual ? "border-[#a772ca]" : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              <Image src={src} alt="" fill sizes="96px" className="object-cover" unoptimized />
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
