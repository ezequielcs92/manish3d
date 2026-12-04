// Recibe el modelo leído en MakerWorld, lo guarda un rato en el almacenamiento
// de la extensión y abre la pantalla de importar del panel con su id en el hash.

const DEFAULT_BASE = "https://www.manish3d.com";
const VIGENCIA_MS = 60 * 60 * 1000;

async function limpiarViejos() {
  const todo = await chrome.storage.local.get(null);
  const vencidos = Object.entries(todo)
    .filter(([key, value]) => key.startsWith("import:") && Date.now() - (value?.createdAt ?? 0) > VIGENCIA_MS)
    .map(([key]) => key);
  if (vencidos.length) await chrome.storage.local.remove(vencidos);
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg?.type !== "mw-import") return false;

  (async () => {
    await limpiarViejos();
    const id = crypto.randomUUID();
    await chrome.storage.local.set({ [`import:${id}`]: { ...msg.payload, importId: id, createdAt: Date.now() } });
    const { baseUrl } = await chrome.storage.sync.get({ baseUrl: DEFAULT_BASE });
    await chrome.tabs.create({
      url: `${String(baseUrl).replace(/\/$/, "")}/admin/productos/importar#mw=${id}`,
      index: sender.tab ? sender.tab.index + 1 : undefined,
    });
    sendResponse({ ok: true });
  })().catch((error) => sendResponse({ ok: false, error: String(error) }));

  return true;
});
