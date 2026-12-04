/**
 * Datos que la extensión "Manish 3D · MakerWorld" lee de la página de un
 * modelo y le pasa a /admin/productos/importar. Vienen de un sitio ajeno: se
 * validan campo por campo y nunca se renderizan como HTML.
 */

export const MW_MESSAGE_SOURCE = "manish3d-makerworld";
export const MW_PAGE_SOURCE = "manish3d-importar";

export type MakerWorldProfile = {
  id: number;
  title: string;
  /** Tiempo estimado de impresión, en segundos. */
  seconds: number;
  grams: number;
  plates: number;
  filament: string | null;
  colors: number;
  needAms: boolean;
};

export type MakerWorldImage = {
  /** Imagen ya descargada por la extensión, como data URL. */
  dataUrl: string;
  name: string;
};

export type MakerWorldImport = {
  importId: string;
  modelId: number;
  url: string;
  title: string;
  creator: string | null;
  license: string | null;
  selectedProfileId: number | null;
  profiles: MakerWorldProfile[];
  images: MakerWorldImage[];
};

const IMAGENES_MAX = 6;
const DATA_URL_MAX = 12 * 1024 * 1024;

function texto(value: unknown, max = 300) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function numero(value: unknown) {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function parsePerfil(raw: unknown): MakerWorldProfile | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const id = numero(p.id);
  if (!id) return null;
  return {
    id,
    title: texto(p.title) || `Perfil ${id}`,
    seconds: numero(p.seconds),
    grams: numero(p.grams),
    plates: Math.max(1, Math.round(numero(p.plates))),
    filament: texto(p.filament, 40) || null,
    colors: Math.round(numero(p.colors)),
    needAms: p.needAms === true,
  };
}

function parseImagen(raw: unknown): MakerWorldImage | null {
  if (!raw || typeof raw !== "object") return null;
  const img = raw as Record<string, unknown>;
  const dataUrl = typeof img.dataUrl === "string" ? img.dataUrl : "";
  // Solo imágenes rasterizadas: un SVG podría traer scripts.
  if (!/^data:image\/(jpeg|png|webp|gif);base64,/.test(dataUrl) || dataUrl.length > DATA_URL_MAX) return null;
  return { dataUrl, name: texto(img.name, 120) || "foto" };
}

/** Devuelve null si el mensaje no tiene la forma esperada. */
export function parseMakerWorldImport(raw: unknown): MakerWorldImport | null {
  if (!raw || typeof raw !== "object") return null;
  const d = raw as Record<string, unknown>;
  const url = texto(d.url, 500);
  if (!/^https:\/\/makerworld\.com\//.test(url)) return null;

  const profiles = (Array.isArray(d.profiles) ? d.profiles : [])
    .map(parsePerfil)
    .filter((p): p is MakerWorldProfile => p !== null);
  if (!profiles.length) return null;

  const images = (Array.isArray(d.images) ? d.images : [])
    .map(parseImagen)
    .filter((img): img is MakerWorldImage => img !== null)
    .slice(0, IMAGENES_MAX);

  const selected = numero(d.selectedProfileId);

  return {
    importId: texto(d.importId, 80),
    modelId: numero(d.modelId),
    url,
    title: texto(d.title, 200) || "Modelo de MakerWorld",
    creator: texto(d.creator, 120) || null,
    license: texto(d.license, 120) || null,
    selectedProfileId: profiles.some((p) => p.id === selected) ? selected : null,
    profiles,
    images,
  };
}

/**
 * Lectura conservadora de la licencia: solo se da por permitida la venta cuando
 * la licencia lo dice claramente. Ante la duda, se avisa.
 */
export function licenseVerdict(license: string | null): { ok: boolean; text: string } {
  if (!license) return { ok: false, text: "MakerWorld no informa la licencia: revisala en la página del modelo antes de vender." };
  const valor = license.toUpperCase();
  if (valor.includes("NC") || valor.includes("NON-COMMERCIAL") || valor.includes("NONCOMMERCIAL")) {
    return { ok: false, text: `Licencia ${license}: no permite vender impresiones.` };
  }
  if (valor.includes("STANDARD DIGITAL FILE")) {
    return {
      ok: false,
      text: `Licencia ${license}: por defecto no permite vender impresiones sin permiso del autor. Revisá si el modelo ofrece licencia comercial.`,
    };
  }
  if (valor.startsWith("CC")) {
    return { ok: true, text: `Licencia ${license}: permite uso comercial, citando al autor.` };
  }
  return { ok: false, text: `Licencia ${license}: revisá las condiciones antes de vender.` };
}

export function formatDuration(seconds: number) {
  const totalMin = Math.round(seconds / 60);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h ? `${h} h ${m.toString().padStart(2, "0")} min` : `${m} min`;
}
