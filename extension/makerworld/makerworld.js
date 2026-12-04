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

  function perfiles(diseno) {
    return (diseno.instances ?? []).map((inst) => {
      const filamentos = Array.isArray(inst.instanceFilaments) ? inst.instanceFilaments : [];
      const placas = inst.extention?.modelInfo?.plates;
      return {
        id: inst.id,
        title: inst.titleTranslated || inst.title || "",
        seconds: Number(inst.prediction) || 0,
        grams: Number(inst.weight) || filamentos.reduce((total, f) => total + (Number(f.usedG) || 0), 0),
        plates: Array.isArray(placas) && placas.length ? placas.length : 1,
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

  async function descargarFoto(url) {
    try {
      const respuesta = await fetch(url, { credentials: "omit" });
      if (!respuesta.ok) return null;
      const blob = await respuesta.blob();
      if (!/^image\/(jpeg|png|webp|gif)$/.test(blob.type) || blob.size > FOTO_PESO_MAX) return null;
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
