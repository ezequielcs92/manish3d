// Corre en makerworld.com. En las páginas de modelo agrega el botón
// "Importar a Manish 3D", lee los datos del modelo y descarga las fotos.
// Todo pasa en la pestaña del usuario: no hay servidores intermedios.

(() => {
  if (window.top !== window) return;

  const FOTOS_MAX = 6;
  const FOTO_PESO_MAX = 8 * 1024 * 1024;
  let host = null;

  const modelIdDeUrl = () => Number(location.pathname.match(/\/models\/(\d+)/)?.[1] ?? 0);

  function leerNextData(doc) {
    const el = doc.getElementById("__NEXT_DATA__");
    if (!el) return null;
    try {
      return JSON.parse(el.textContent)?.props?.pageProps?.design ?? null;
    } catch {
      return null;
    }
  }

  // MakerWorld navega sin recargar: si el __NEXT_DATA__ de la pestaña es de
  // otro modelo, se vuelve a pedir la página actual con la sesión del usuario.
  async function leerDiseno() {
    const id = modelIdDeUrl();
    const actual = leerNextData(document);
    if (actual?.id === id) return actual;
    const html = await (await fetch(location.href, { credentials: "include" })).text();
    const diseno = leerNextData(new DOMParser().parseFromString(html, "text/html"));
    if (diseno?.id !== id) throw new Error("No se pudieron leer los datos del modelo. Recargá la página y probá de nuevo.");
    return diseno;
  }

  // Impresoras Bambu de un solo pico, como la Kobra X: los cambios de color
  // purgan filamento y suman tiempo. MakerWorld muestra a veces el tiempo de
  // una con cambio de cabezal (H2C, P3C…), que casi no purga y da mucho menos.
  const UN_PICO = ["BL-P001", "C12", "N2S", "N7", "BL-P002", "C11", "C13", "N1", "N9"];

  const conPlacas = (info) => Array.isArray(info?.plates) && info.plates.length > 0;

  const mapPlacas = (plates) =>
    plates.map((placa, i) => ({
      index: Number(placa.index) || i + 1,
      name: placa.name || `Placa ${i + 1}`,
      seconds: Number(placa.prediction) || 0,
      grams: Number(placa.weight) || 0,
    }));

  // Todas las impresoras para las que MakerWorld calculó el perfil: la original
  // y las compatibles. Cada una con sus placas, tiempos y pesos.
  function variantes(inst) {
    const ext = inst.extention ?? {};
    const lista = [];
    if (conPlacas(ext.modelInfo)) {
      const c = ext.modelInfo.compatibility ?? {};
      lista.push({ printer: c.devProductName ?? "Original", model: c.devModelName ?? "", plates: mapPlacas(ext.modelInfo.plates) });
    }
    for (const otra of Array.isArray(ext.otherCompatibilityModelInfo) ? ext.otherCompatibilityModelInfo : []) {
      if (!conPlacas(otra?.modelInfo)) continue;
      lista.push({ printer: otra.devProductName ?? otra.devModelName ?? "", model: otra.devModelName ?? "", plates: mapPlacas(otra.modelInfo.plates) });
    }
    return lista.map((v) => ({ ...v, singleNozzle: UN_PICO.includes(v.model) }));
  }

  // Por defecto, la original si es de un pico; si no, la primera de un pico
  // según el orden de UN_PICO; si no hay ninguna, la original.
  function varianteInicial(lista) {
    if (lista[0]?.singleNozzle) return 0;
    for (const modelo of UN_PICO) {
      const i = lista.findIndex((v) => v.model === modelo);
      if (i >= 0) return i;
    }
    return 0;
  }

  function perfiles(diseno) {
    return (diseno.instances ?? []).map((inst) => {
      const filamentos = Array.isArray(inst.instanceFilaments) ? inst.instanceFilaments : [];
      const lista = variantes(inst);
      const inicial = lista[varianteInicial(lista)];
      const placas = inicial?.plates ?? [];
      const suma = (campo) => placas.reduce((total, placa) => total + placa[campo], 0);
      return {
        id: inst.id,
        title: inst.titleTranslated || inst.title || "",
        seconds: placas.length ? suma("seconds") : Number(inst.prediction) || 0,
        grams: placas.length
          ? suma("grams")
          : Number(inst.weight) || filamentos.reduce((total, f) => total + (Number(f.usedG) || 0), 0),
        plates: placas.length || 1,
        platesDetail: placas,
        printer: inicial?.printer ?? null,
        variants: lista,
        filament: filamentos[0]?.type ?? null,
        colors: filamentos.length || Number(inst.materialColorCnt) || 1,
        needAms: inst.needAms === true,
      };
    });
  }

  function urlsDeFotos(diseno) {
    const fotos = [
      diseno.coverUrl,
      ...(diseno.designExtension?.design_pictures ?? []).map((p) => p?.url),
      ...(diseno.designExtension?.real_pictures ?? []).map((p) => p?.url),
    ].filter((url) => typeof url === "string" && url.startsWith("https://"));
    return [...new Set(fotos)].slice(0, FOTOS_MAX);
  }

  // El CDN de MakerWorld suele mandar las fotos como application/octet-stream,
  // así que el formato se reconoce por los primeros bytes del archivo.
  async function tipoDeImagen(blob) {
    const b = new Uint8Array(await blob.slice(0, 12).arrayBuffer());
    if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
    if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
    if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46) return "image/gif";
    if (b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) {
      return "image/webp";
    }
    return null;
  }

  async function descargarFoto(url) {
    try {
      const respuesta = await fetch(url, { credentials: "omit" });
      if (!respuesta.ok) return null;
      const original = await respuesta.blob();
      if (original.size > FOTO_PESO_MAX) return null;
      const tipo = await tipoDeImagen(original);
      if (!tipo) return null;
      const blob = new Blob([original], { type: tipo });
      const dataUrl = await new Promise((resolve, reject) => {
        const lector = new FileReader();
        lector.onload = () => resolve(lector.result);
        lector.onerror = () => reject(lector.error);
        lector.readAsDataURL(blob);
      });
      return { dataUrl, name: url.split("/").pop() ?? "foto" };
    } catch {
      return null;
    }
  }

  async function importar(boton) {
    boton.disabled = true;
    boton.textContent = "Leyendo modelo…";
    try {
      const diseno = await leerDiseno();
      const lista = perfiles(diseno);
      if (!lista.length) throw new Error("Este modelo no tiene perfiles de impresión publicados.");

      boton.textContent = "Bajando fotos…";
      const imagenes = (await Promise.all(urlsDeFotos(diseno).map(descargarFoto))).filter(Boolean);
      const perfilDelHash = Number(location.hash.match(/profileId-(\d+)/)?.[1] ?? 0);

      const payload = {
        modelId: diseno.id,
        url: `https://makerworld.com/es/models/${diseno.id}`,
        title: diseno.titleTranslated || diseno.title || "",
        creator: diseno.designCreator?.name ?? null,
        license: diseno.license || null,
        selectedProfileId: perfilDelHash || diseno.defaultInstanceId || null,
        profiles: lista,
        images: imagenes,
      };

      const respuesta = await chrome.runtime.sendMessage({ type: "mw-import", payload });
      if (!respuesta?.ok) throw new Error(respuesta?.error ?? "La extensión no respondió.");
      boton.textContent = "Abierto en el panel ✓";
    } catch (error) {
      boton.textContent = "Importar a Manish 3D";
      alert(`Manish 3D: ${error instanceof Error ? error.message : error}`);
    } finally {
      setTimeout(() => {
        boton.disabled = false;
        boton.textContent = "Importar a Manish 3D";
      }, 2500);
    }
  }

  function crearBoton() {
    host = document.createElement("div");
    // Shadow DOM: los estilos de MakerWorld no tocan el botón y viceversa.
    const sombra = host.attachShadow({ mode: "closed" });
    sombra.innerHTML = `
      <style>
        button {
          position: fixed; right: 20px; bottom: 20px; z-index: 2147483647;
          padding: 12px 18px; border: 0; border-radius: 999px; cursor: pointer;
          font: 700 14px/1 system-ui, sans-serif; color: #fff; background: #6f2fa3;
          box-shadow: 0 10px 30px rgba(111, 47, 163, 0.35);
        }
        button:hover { background: #8544b5; }
        button:disabled { opacity: 0.7; cursor: progress; }
      </style>
      <button type="button">Importar a Manish 3D</button>`;
    const boton = sombra.querySelector("button");
    boton.addEventListener("click", () => importar(boton));
    document.body.appendChild(host);
  }

  // El botón aparece solo en páginas de modelo, también al navegar sin recargar.
  function sincronizar() {
    const enModelo = modelIdDeUrl() > 0;
    if (enModelo && !host) crearBoton();
    if (!enModelo && host) {
      host.remove();
      host = null;
    }
  }

  sincronizar();
  setInterval(sincronizar, 1000);
})();
