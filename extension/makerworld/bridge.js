// Corre en /admin/productos/importar del panel. Le entrega a la página el
// modelo guardado por la extensión, solo en el mismo origen.

(async () => {
  const match = location.hash.match(/mw=([\w-]+)/);
  if (!match) return;

  const key = `import:${match[1]}`;
  const guardado = (await chrome.storage.local.get(key))[key];
  const mensaje = guardado
    ? { source: "manish3d-makerworld", payload: guardado }
    : {
        source: "manish3d-makerworld",
        error: "Esta importación venció (dura una hora). Volvé a tocar el botón en la página del modelo en MakerWorld.",
      };

  const enviar = () => window.postMessage(mensaje, location.origin);

  // La página avisa "ready" hasta recibir los datos; respondemos a cada aviso.
  window.addEventListener("message", (evento) => {
    if (evento.source !== window || evento.origin !== location.origin) return;
    if (evento.data?.source === "manish3d-importar" && evento.data.type === "ready") enviar();
  });
  enviar();
})();
