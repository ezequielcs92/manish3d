"use client";

import Image from "next/image";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { uploadProductImage } from "@/lib/admin/upload-image";
import { IconUpload } from "./icons";

type Foto = { key: string; url?: string; preview: string; subiendo: boolean; error?: string };

const IMAGENES_MAX = 6;

/**
 * Galería de fotos con arrastrar y soltar. Sube cada foto comprimida directo al
 * bucket y deja las URLs, en orden, en un campo oculto "images" del formulario.
 * La primera es la principal.
 */
export function PhotoGallery({
  initial,
  folder,
  onUploadingChange,
}: {
  initial: string[];
  folder: string;
  onUploadingChange?: (subiendo: boolean) => void;
}) {
  const [fotos, setFotos] = useState<Foto[]>(initial.map((url) => ({ key: url, url, preview: url, subiendo: false })));
  const [arrastrando, setArrastrando] = useState(false);
  const inputFotos = useRef<HTMLInputElement>(null);

  const subiendo = fotos.some((foto) => foto.subiendo);
  const urls = fotos.filter((foto) => foto.url && !foto.error).map((foto) => foto.url as string);

  useEffect(() => {
    onUploadingChange?.(subiendo);
  }, [subiendo, onUploadingChange]);

  async function agregarFotos(lista: FileList | File[]) {
    const lugares = IMAGENES_MAX - fotos.filter((foto) => !foto.error).length;
    const nuevas = Array.from(lista).slice(0, Math.max(0, lugares));
    if (!nuevas.length) return;

    const pendientes: Foto[] = nuevas.map((archivo) => ({
      key: `${Date.now()}-${archivo.name}-${Math.random()}`,
      preview: URL.createObjectURL(archivo),
      subiendo: true,
    }));
    setFotos((actuales) => [...actuales, ...pendientes]);

    await Promise.all(
      nuevas.map(async (archivo, indice) => {
        const { key } = pendientes[indice];
        try {
          const url = await uploadProductImage(archivo, folder);
          setFotos((actuales) => actuales.map((foto) => (foto.key === key ? { ...foto, url, subiendo: false } : foto)));
        } catch (error) {
          const mensaje = error instanceof Error ? error.message : "No se pudo subir la foto.";
          setFotos((actuales) =>
            actuales.map((foto) => (foto.key === key ? { ...foto, subiendo: false, error: mensaje } : foto)),
          );
        }
      }),
    );
  }

  function quitar(key: string) {
    setFotos((actuales) => actuales.filter((foto) => foto.key !== key));
  }

  // La principal es la primera: es la que se ve en la tarjeta y al compartir.
  function hacerPrincipal(key: string) {
    setFotos((actuales) => {
      const elegida = actuales.find((foto) => foto.key === key);
      return elegida ? [elegida, ...actuales.filter((foto) => foto.key !== key)] : actuales;
    });
  }

  function soltar(evento: DragEvent<HTMLDivElement>) {
    evento.preventDefault();
    setArrastrando(false);
    if (evento.dataTransfer.files.length) agregarFotos(evento.dataTransfer.files);
  }

  return (
    <>
      <input type="hidden" name="images" value={JSON.stringify(urls)} />
      <div className="flex items-baseline justify-between">
        <h2 className="text-lg font-black">Fotos</h2>
        <span className="text-xs font-semibold text-[#8b8490]">
          {urls.length}/{IMAGENES_MAX}
        </span>
      </div>

      <div
        onDragOver={(evento) => {
          evento.preventDefault();
          setArrastrando(true);
        }}
        onDragLeave={() => setArrastrando(false)}
        onDrop={soltar}
        onClick={() => inputFotos.current?.click()}
        className={`mt-4 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition ${
          arrastrando ? "border-[#6f2fa3] bg-[#f1ebf6]" : "border-[#441a66]/20 hover:border-[#8a62ab] hover:bg-[#faf8fc]"
        }`}
      >
        <IconUpload className="size-8 text-[#8a62ab]" />
        <p className="mt-2 text-sm font-bold text-[#6f2fa3]">
          {arrastrando ? "Soltá las fotos acá" : "Arrastrá fotos o hacé clic para elegir"}
        </p>
        <p className="mt-1 text-xs text-[#8b8490]">Se optimizan solas antes de subir. Hasta {IMAGENES_MAX}.</p>
        <input
          ref={inputFotos}
          type="file"
          accept="image/*"
          multiple
          className="hidden"
          onChange={(evento) => {
            if (evento.target.files) agregarFotos(evento.target.files);
            evento.target.value = "";
          }}
        />
      </div>

      {fotos.length ? (
        <div className="mt-4 grid grid-cols-3 gap-3">
          {fotos.map((foto, indice) => (
            <div
              key={foto.key}
              className={`relative aspect-square overflow-hidden rounded-xl border-2 ${
                foto.error ? "border-red-300" : indice === 0 ? "border-[#6f2fa3]" : "border-transparent"
              }`}
            >
              <Image src={foto.preview} alt="" fill className="object-cover" unoptimized />

              {foto.subiendo ? (
                <div className="absolute inset-0 flex items-center justify-center bg-white/70 text-xs font-bold text-[#6f2fa3]">
                  Subiendo…
                </div>
              ) : null}
              {foto.error ? (
                <div className="absolute inset-0 flex items-center justify-center bg-red-50/95 p-2 text-center text-[0.65rem] font-semibold text-red-700">
                  {foto.error}
                </div>
              ) : null}

              <button
                type="button"
                onClick={() => quitar(foto.key)}
                aria-label="Quitar foto"
                className="absolute right-1.5 top-1.5 flex size-6 items-center justify-center rounded-full bg-white text-sm font-bold text-red-600 shadow"
              >
                ×
              </button>
              {!foto.error && !foto.subiendo ? (
                <button
                  type="button"
                  onClick={() => hacerPrincipal(foto.key)}
                  className={`absolute inset-x-1.5 bottom-1.5 rounded-md py-1 text-[0.65rem] font-bold ${
                    indice === 0 ? "bg-[#6f2fa3] text-white" : "bg-white/90 text-[#10091b] hover:bg-white"
                  }`}
                >
                  {indice === 0 ? "★ Principal" : "☆ Hacer principal"}
                </button>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </>
  );
}
